// Package uploads takes in files people upload (an applicant's documents, a
// teacher's handouts, a student's work) and keeps them in private storage.
//
// A file is checked before it goes anywhere: at most MaxFileBytes, and a PDF,
// JPEG, PNG or WebP by its content, whatever its name says. Its key is queued
// for deletion before it is stored, and the caller takes it off the queue in
// the transaction that saves its row, so a file whose row never gets saved is
// deleted (see stored_file_deletions and stored_files_in_use).
package uploads

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"path"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/cloudinary"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
)

const (
	// MaxFileBytes is the largest file anyone can upload.
	MaxFileBytes = 5 << 20
	// MaxBodyBytes is an upload route's body limit: one file and the
	// multipart framing around it.
	MaxBodyBytes = MaxFileBytes + 64<<10
	// Timeout is how long an upload may take, from the first byte in to the
	// file being stored: a 5 MB file over a slow mobile connection needs far
	// more than the default request timeout.
	Timeout = 2 * time.Minute
	// UnsavedGrace is how long after an upload starts its file is deleted if
	// its row was never saved (the request failed or the API stopped).
	UnsavedGrace = time.Hour
	// LinkTTL is how long a link to an uploaded file works. The web app asks
	// for one when the user clicks, and opens it at once.
	LinkTTL = 5 * time.Minute
	// SaveTimeout bounds saving an upload's row once its file is stored. It
	// doesn't follow the request, so a client that leaves then can't make a
	// saved file look unsaved (see DeleteSoon).
	SaveTimeout = 15 * time.Second
	// maxFileNameRunes matches the file_name columns.
	maxFileNameRunes = 200
	// maxInFlight and maxPerUser cap how many uploads one API process holds
	// in memory at once (each up to MaxFileBytes).
	maxInFlight = 20
	maxPerUser  = 3
)

// FileStore keeps uploaded files private: they can only be fetched through
// links that expire. Callers choose each key (NewKey) and never reuse one.
// cloudinary.Client implements it.
type FileStore interface {
	PutPrivate(ctx context.Context, key string, body io.Reader, format string) error
	DeletePrivate(ctx context.Context, key string) error
	PrivateURL(key string, expiresAt time.Time) (string, error)
}

// Queue is the stored_file_deletions queue; *db.Queries implements it.
type Queue interface {
	QueueStoredFileDeletion(ctx context.Context, arg db.QueueStoredFileDeletionParams) error
	QueueUnsavedUploadDeletion(ctx context.Context, storageKey string) error
}

// ErrStorage is returned by Put when the file couldn't be stored for a reason
// that isn't the file's: the caller answers 502 (see WriteStorageError).
var ErrStorage = errors.New("file storage failed")

// ErrTooLarge is a file over MaxFileBytes, or a body over the route's limit.
var ErrTooLarge = errors.New("upload too large")

// Invalid is a file that can't be taken, with a message for the person who
// sent it. Callers report it on their "file" field.
type Invalid struct{ Message string }

func (e *Invalid) Error() string { return e.Message }

func invalid(message string) *Invalid { return &Invalid{Message: message} }

// Message is what to tell the person for an error from Read or Put that is
// theirs to fix (a file that's too large or can't be read), and false for
// anything else.
func Message(err error) (string, bool) {
	var bad *Invalid
	switch {
	case errors.Is(err, ErrTooLarge):
		return "The file is over 5 MB", true
	case errors.As(err, &bad):
		return bad.Message, true
	}
	return "", false
}

// types are the formats anyone can upload, as http.DetectContentType names
// them, with the file name extensions each may have. The first is the one
// given to a file without a fitting one.
var types = map[string][]string{
	"application/pdf": {".pdf"},
	"image/jpeg":      {".jpg", ".jpeg"},
	"image/png":       {".png"},
	"image/webp":      {".webp"},
}

// storageFormats names each of types the way the file store does, which
// checks the stored file is that format.
var storageFormats = map[string]string{
	"application/pdf": "pdf",
	"image/jpeg":      "jpg",
	"image/png":       "png",
	"image/webp":      "webp",
}

// File is an upload read from the request and checked.
type File struct {
	Data        []byte
	Name        string
	ContentType string
}

// Size is the file's length in bytes.
func (f File) Size() int32 {
	return int32(len(f.Data)) //nolint:gosec // at most MaxFileBytes
}

// Link matches FileLinkSchema in @repo/types: a link to a stored file that
// works until ExpiresAt.
type Link struct {
	URL       string    `json:"url"`
	ExpiresAt time.Time `json:"expires_at"`
}

// Gate counts the uploads in progress in this process, overall and per
// account, so slow uploads can't pile up in memory. Upload routes use the
// process's one gate through Enter and Leave.
type Gate struct {
	mu      sync.Mutex
	total   int
	perUser map[string]int
}

// NewGate returns an empty gate.
func NewGate() *Gate {
	return &Gate{perUser: map[string]int{}}
}

// Enter takes a place for user's upload. It answers and returns false when
// there is none; otherwise the caller must Leave.
func (g *Gate) Enter(c *gin.Context, user string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	switch {
	case g.perUser[user] >= maxPerUser:
		response.Error(c, http.StatusTooManyRequests, constants.RateLimited, "Wait for your other uploads to finish, then try again")
		return false
	case g.total >= maxInFlight:
		response.Error(c, http.StatusServiceUnavailable, constants.StorageUnavailable, "Too many uploads right now. Try again in a minute.")
		return false
	}
	g.total++
	g.perUser[user]++
	return true
}

// Leave gives back the place Enter took.
func (g *Gate) Leave(user string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.total--
	if g.perUser[user]--; g.perUser[user] <= 0 {
		delete(g.perUser, user)
	}
}

// gate is the process's one Gate, shared by every upload route.
var gate = NewGate()

// Enter takes a place in the process's gate (see Gate.Enter).
func Enter(c *gin.Context, user string) bool { return gate.Enter(c, user) }

// Leave gives back a place Enter took.
func Leave(user string) { gate.Leave(user) }

// Available answers 503 and returns false when no file storage is configured
// (files is nil).
func Available(c *gin.Context, files FileStore) bool {
	if files == nil {
		response.Error(c, http.StatusServiceUnavailable, constants.StorageUnavailable, "Uploads aren't available right now")
		return false
	}
	return true
}

// Read reads the multipart part named "file", and checks its size and
// format. A missing or unfit file is an *Invalid; a file or body over the
// limit is ErrTooLarge.
func Read(c *gin.Context) (File, error) {
	reader, err := c.Request.MultipartReader()
	if err != nil {
		return File{}, invalid("Send the file as multipart/form-data, in a field named file")
	}
	for {
		part, err := reader.NextPart()
		if errors.Is(err, io.EOF) {
			return File{}, invalid("Choose a file to upload")
		}
		if err != nil {
			return File{}, readError(err)
		}
		if part.FormName() != "file" {
			continue
		}
		return check(part)
	}
}

func check(part *multipart.Part) (File, error) {
	data, err := io.ReadAll(io.LimitReader(part, MaxFileBytes+1))
	if err != nil {
		return File{}, readError(err)
	}
	if len(data) > MaxFileBytes {
		return File{}, ErrTooLarge
	}
	if len(data) == 0 {
		return File{}, invalid("The file is empty")
	}
	contentType := http.DetectContentType(data)
	if _, ok := types[contentType]; !ok {
		return File{}, invalid("Upload a PDF, JPEG, PNG or WebP file")
	}
	return File{Data: data, Name: CleanFileName(part.FileName(), contentType), ContentType: contentType}, nil
}

// readError tells a body over the limit from a broken one.
func readError(err error) error {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return ErrTooLarge
	}
	return invalid("The upload didn't come through whole. Try again.")
}

// CleanFileName makes the name a file was uploaded with safe to keep and show:
// no folders, control or invisible formatting characters (such as
// right-to-left overrides that disguise an extension), at most
// maxFileNameRunes, and an extension that fits what the file is.
func CleanFileName(name, contentType string) string {
	name = strings.ToValidUTF8(name, "")
	name = path.Base(strings.ReplaceAll(name, `\`, "/"))
	name = strings.Map(func(r rune) rune {
		switch {
		case unicode.IsSpace(r):
			return ' '
		case unicode.IsControl(r) || unicode.Is(unicode.Cf, r):
			return -1
		}
		return r
	}, name)
	name = strings.Join(strings.Fields(name), " ")
	if name == "." || name == "/" {
		name = ""
	}

	exts := types[contentType]
	ext := path.Ext(name)
	lower := strings.ToLower(ext)
	base := name
	switch {
	case slices.Contains(exts, lower):
		base = strings.TrimSuffix(name, ext)
	case isKnownExt(lower):
		// Named as another of the formats: the content wins.
		base = strings.TrimSuffix(name, path.Ext(name))
		ext = exts[0]
	default:
		ext = exts[0]
	}
	base = strings.TrimSpace(base)
	if base == "" {
		base = "document"
	}
	if limit := maxFileNameRunes - utf8.RuneCountInString(ext); utf8.RuneCountInString(base) > limit {
		base = strings.TrimSpace(string([]rune(base)[:limit]))
	}
	return base + ext
}

func isKnownExt(ext string) bool {
	for _, exts := range types {
		if slices.Contains(exts, ext) {
			return true
		}
	}
	return false
}

// NewKey names a new stored file under prefix (such as
// "assignments/<id>"). It is random, so a replacement never overwrites the
// file it replaces before its row is saved, and says nothing about the person
// or the file.
func NewKey(prefix string) (string, error) {
	random := make([]byte, 16)
	if _, err := rand.Read(random); err != nil {
		return "", err
	}
	return prefix + "/" + hex.EncodeToString(random), nil
}

// Put stores the file under a new key below prefix and returns the key. The
// key is queued for deletion first, so the caller must take it off the queue
// (UnqueueStoredFileDeletion) in the transaction that saves its row, and call
// DeleteSoon if that fails.
//
// A file the storage service can't read is an *Invalid; any other failure is
// ErrStorage (already logged). A file that may have been stored all the same
// is made due for deletion.
func Put(c *gin.Context, files FileStore, queue Queue, prefix string, file File) (string, error) {
	ctx := c.Request.Context()
	key, err := NewKey(prefix)
	if err != nil {
		return "", err
	}
	if err := queue.QueueStoredFileDeletion(ctx, db.QueueStoredFileDeletionParams{
		StorageKey:   key,
		DelaySeconds: int32(UnsavedGrace / time.Second),
	}); err != nil {
		return "", err
	}
	if err := files.PutPrivate(ctx, key, bytes.NewReader(file.Data), storageFormats[file.ContentType]); err != nil {
		// It may have been stored all the same (a timeout after the upload).
		DeleteSoon(c, queue, key)
		if errors.Is(err, cloudinary.ErrRejected) {
			rlog.Warn(c, "uploaded file rejected by storage", "error", err.Error(), "content_type", file.ContentType)
			return "", invalid("This file couldn't be read. Check it opens, or upload a different one.")
		}
		rlog.Error(c, "store uploaded file", err)
		return "", ErrStorage
	}
	return key, nil
}

// WriteStorageError answers 502 for ErrStorage.
func WriteStorageError(c *gin.Context) {
	response.Error(c, http.StatusBadGateway, constants.StorageUnavailable, "The file couldn't be stored. Try again.")
}

// SaveContext is the context to save an upload's row in, once its file is
// stored: it outlives the request by up to SaveTimeout.
func SaveContext(c *gin.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(c.Request.Context()), SaveTimeout)
}

// DeleteSoon makes a queued file due for deletion now, for an upload that
// won't be saved. A row that points to it after all (a save that committed
// although it answered an error) keeps it. If this fails too, the file is
// deleted when its grace ends.
func DeleteSoon(c *gin.Context, queue Queue, key string) {
	// The request's context may be what ran out.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 5*time.Second)
	defer cancel()
	if err := queue.QueueUnsavedUploadDeletion(ctx, key); err != nil {
		rlog.Error(c, "queue unsaved upload for deletion", err)
	}
}

// WriteLink answers with a link to the stored file that works for LinkTTL.
func WriteLink(c *gin.Context, files FileStore, key string) {
	expiresAt := time.Now().Add(LinkTTL)
	url, err := files.PrivateURL(key, expiresAt)
	if err != nil {
		rlog.Error(c, "sign file link", err)
		response.Internal(c)
		return
	}
	// The link is a credential while it lasts: keep it out of caches.
	c.Header("Cache-Control", "no-store")
	response.OK(c, http.StatusOK, "File link", Link{URL: url, ExpiresAt: expiresAt.UTC().Truncate(time.Second)})
}
