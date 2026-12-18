package admissions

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
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	"github.com/suprimkhatri77/school-ms/api/internal/cloudinary"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

const (
	// MaxDocumentBytes is the largest file an applicant can upload.
	MaxDocumentBytes = 5 << 20
	// MaxUploadBodyBytes is the upload route's body limit: one file and the
	// multipart framing around it.
	MaxUploadBodyBytes = MaxDocumentBytes + 64<<10
	// UploadTimeout is how long an upload may take, from the first byte in to
	// the file being stored: a 5 MB file over a slow mobile connection needs far
	// more than the default request timeout.
	UploadTimeout = 2 * time.Minute
	// unsavedUploadGrace is how long after an upload starts its file is deleted
	// if its row was never saved (the request failed or the API stopped).
	unsavedUploadGrace = time.Hour
	// downloadLinkTTL is how long a link to an uploaded file works. The web
	// app asks for one when the applicant clicks, and opens it at once.
	downloadLinkTTL = 5 * time.Minute
	// maxFileNameRunes matches application_documents.file_name.
	maxFileNameRunes = 200
	// saveUploadTimeout bounds saving an upload's row once its file is
	// stored. It doesn't follow the request, so a client that leaves then
	// can't make a saved file look unsaved (see deleteSoon).
	saveUploadTimeout = 15 * time.Second
	// maxUploadsInFlight and maxUploadsPerUser cap how many uploads one API
	// process holds in memory at once (each up to MaxDocumentBytes).
	maxUploadsInFlight = 20
	maxUploadsPerUser  = 3
)

// DocumentPath is the route of one document of an application, relative to
// the API prefix. Its upload (PUT) sets its own body limit and timeout.
const DocumentPath = "/applications/:id/documents/:documentId"

// FileStore keeps uploaded files private: they can only be fetched through
// links that expire. The handler chooses each key and never reuses one.
// cloudinary.Client implements it.
type FileStore interface {
	PutPrivate(ctx context.Context, key string, body io.Reader, format string) error
	DeletePrivate(ctx context.Context, key string) error
	PrivateURL(key string, expiresAt time.Time) (string, error)
}

// documentTypes are the formats an applicant can upload, as
// http.DetectContentType names them, with the file name extensions each may
// have. The first is the one given to a file without a fitting one.
var documentTypes = map[string][]string{
	"application/pdf": {".pdf"},
	"image/jpeg":      {".jpg", ".jpeg"},
	"image/png":       {".png"},
	"image/webp":      {".webp"},
}

// storageFormats names each of documentTypes the way the file store does,
// which checks the stored file is that format.
var storageFormats = map[string]string{
	"application/pdf": "pdf",
	"image/jpeg":      "jpg",
	"image/png":       "png",
	"image/webp":      "webp",
}

// uploadGate counts the uploads in progress in this process, overall and per
// account, so slow uploads can't pile up in memory.
type uploadGate struct {
	mu      sync.Mutex
	total   int
	perUser map[string]int
}

func newUploadGate() *uploadGate {
	return &uploadGate{perUser: map[string]int{}}
}

// enter takes a place for user's upload. It answers and returns false when
// there is none; otherwise the caller must leave.
func (g *uploadGate) enter(c *gin.Context, user string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	switch {
	case g.perUser[user] >= maxUploadsPerUser:
		response.Error(c, http.StatusTooManyRequests, constants.RateLimited, "Wait for your other uploads to finish, then try again")
		return false
	case g.total >= maxUploadsInFlight:
		response.Error(c, http.StatusServiceUnavailable, constants.StorageUnavailable, "Too many uploads right now. Try again in a minute.")
		return false
	}
	g.total++
	g.perUser[user]++
	return true
}

func (g *uploadGate) leave(user string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.total--
	if g.perUser[user]--; g.perUser[user] <= 0 {
		delete(g.perUser, user)
	}
}

// applicationFile matches ApplicationFileSchema in @repo/types: an uploaded
// file, without where it is stored.
type applicationFile struct {
	FileName    string    `json:"file_name"`
	ContentType string    `json:"content_type"`
	SizeBytes   int32     `json:"size_bytes"`
	UploadedAt  time.Time `json:"uploaded_at"`
}

// applicationDocument matches ApplicationDocumentSchema: a document the round
// asks for, with the file uploaded for it, if any.
type applicationDocument struct {
	publicDocument
	File *applicationFile `json:"file"`
}

// documentLink matches DocumentLinkSchema.
type documentLink struct {
	URL       string    `json:"url"`
	ExpiresAt time.Time `json:"expires_at"`
}

// upload is a file read from the request and checked.
type upload struct {
	data        []byte
	fileName    string
	contentType string
}

// errUploadTooLarge is a body over the route's limit.
var errUploadTooLarge = errors.New("upload too large")

func fileError(message string) *fieldErrors {
	return fieldError("file", message)
}

// fieldError is a request refused for one field.
func fieldError(field, message string) *fieldErrors {
	var errs formErrors
	errs.add(field, message)
	return &fieldErrors{message: message, errs: errs}
}

// documentPathIDs reads the application and document IDs, answering 400 if
// either isn't a UUID.
func documentPathIDs(c *gin.Context) (id, documentID pgtype.UUID, ok bool) {
	if id, ok = pathID(c); !ok {
		return
	}
	documentID, ok = validator.ParamUUID(c, "documentId")
	return
}

// filesAvailable answers 503 when no file storage is configured.
func (h *Handler) filesAvailable(c *gin.Context) bool {
	if h.Files == nil {
		response.Error(c, http.StatusServiceUnavailable, constants.StorageUnavailable, "Uploads aren't available right now")
		return false
	}
	return true
}

// UploadDocument stores the file sent for one of the round's documents,
// replacing the one there. The application must be the caller's draft of a
// round that is open today.
//
// The file is checked before it goes anywhere: at most MaxDocumentBytes, and a
// PDF, JPEG, PNG or WebP by its content, whatever its name says. Its key is
// queued for deletion before it is stored and taken off the queue when its row
// is saved, so a file whose row never gets saved is deleted (see
// stored_file_deletions).
func (h *Handler) UploadDocument(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, documentID, ok := documentPathIDs(c)
	if !ok || !h.filesAvailable(c) {
		return
	}
	if !ratelimit.Check(c, h.Limiter, ratelimit.UploadPerUser, utils.UUIDText(actor.ID)) {
		return
	}
	ctx := c.Request.Context()

	// Refuse a locked application before taking in its file.
	if err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		_, err := lockDocumentDraft(ctx, q, id, actor.ID, documentID)
		return err
	}); err != nil {
		writeError(c, err, "Application not found")
		return
	}

	user := utils.UUIDText(actor.ID)
	if !h.uploads.enter(c, user) {
		return
	}
	defer h.uploads.leave(user)

	file, err := readUpload(c)
	if err != nil {
		if errors.Is(err, errUploadTooLarge) {
			writeError(c, fileError("The file is over 5 MB"), "")
			return
		}
		writeError(c, err, "")
		return
	}

	key, err := newStorageKey(id)
	if err != nil {
		writeError(c, err, "")
		return
	}
	if err := h.Store.QueueStoredFileDeletion(ctx, db.QueueStoredFileDeletionParams{
		StorageKey:   key,
		DelaySeconds: int32(unsavedUploadGrace / time.Second),
	}); err != nil {
		writeError(c, err, "")
		return
	}

	if err := h.Files.PutPrivate(ctx, key, bytes.NewReader(file.data), storageFormats[file.contentType]); err != nil {
		// It may have been stored all the same (a timeout after the upload).
		h.deleteSoon(c, key)
		if errors.Is(err, cloudinary.ErrRejected) {
			rlog.Warn(c, "uploaded file rejected by storage", "error", err.Error(), "content_type", file.contentType)
			writeError(c, fileError("This file couldn't be read. Check it opens, or upload a different one."), "")
			return
		}
		rlog.Error(c, "store uploaded file", err)
		response.Error(c, http.StatusBadGateway, constants.StorageUnavailable, "The file couldn't be stored. Try again.")
		return
	}

	// The file is stored: save its row whatever happens to the request now.
	saveCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), saveUploadTimeout)
	defer cancel()
	if err := h.Store.SaveDocument(saveCtx, id, actor.ID, documentID, key, file); err != nil {
		h.deleteSoon(c, key)
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application document uploaded", "application_id", utils.UUIDText(id),
		"document_id", utils.UUIDText(documentID), "content_type", file.contentType, "size_bytes", len(file.data))
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Document uploaded")
}

// deleteSoon makes a queued file due for deletion now, for an upload that
// won't be saved. A row that points to it after all (a save that committed
// although it answered an error) keeps it. If this fails too, the file is
// deleted when its grace ends.
func (h *Handler) deleteSoon(c *gin.Context, key string) {
	// The request's context may be what ran out.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(c.Request.Context()), 5*time.Second)
	defer cancel()
	if err := h.Store.QueueUnsavedUploadDeletion(ctx, key); err != nil {
		rlog.Error(c, "queue unsaved upload for deletion", err)
	}
}

// SaveDocument records the stored file for the document and takes its key off
// the deletion queue, in one transaction under the draft's locks: the file
// counts only once its row is in. A replaced file is queued by a trigger.
func (s *Store) SaveDocument(ctx context.Context, id, applicantID, documentID pgtype.UUID, key string, file upload) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := lockDocumentDraft(ctx, q, id, applicantID, documentID); err != nil {
			return err
		}
		if err := q.UpsertApplicationDocument(ctx, db.UpsertApplicationDocumentParams{
			ApplicationID:   id,
			RoundDocumentID: documentID,
			StorageKey:      key,
			FileName:        file.fileName,
			ContentType:     file.contentType,
			SizeBytes:       int32(len(file.data)), //nolint:gosec // at most MaxUploadBodyBytes
		}); err != nil {
			return err
		}
		return q.UnqueueStoredFileDeletion(ctx, key)
	})
}

// lockDocumentDraft is lockDraft for a change to one of the round's documents,
// which must be on the round's form.
func lockDocumentDraft(ctx context.Context, q *db.Queries, id, applicantID, documentID pgtype.UUID) (lockedDraft, error) {
	draft, err := lockDraft(ctx, q, id, applicantID)
	if err != nil {
		return lockedDraft{}, err
	}
	if _, err := q.GetRoundDocument(ctx, db.GetRoundDocumentParams{ID: documentID, RoundID: draft.round.ID}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return lockedDraft{}, newRuleError(http.StatusNotFound, constants.NotFound, "This document isn't on the application form")
		}
		return lockedDraft{}, err
	}
	return draft, nil
}

// readUpload reads the multipart part named "file", and checks its size and
// format. A missing or unfit file is a fieldErrors at "file"; a body over the
// route's limit is errUploadTooLarge.
func readUpload(c *gin.Context) (upload, error) {
	reader, err := c.Request.MultipartReader()
	if err != nil {
		return upload{}, fileError("Send the file as multipart/form-data, in a field named file")
	}
	for {
		part, err := reader.NextPart()
		if errors.Is(err, io.EOF) {
			return upload{}, fileError("Choose a file to upload")
		}
		if err != nil {
			return upload{}, uploadReadError(err)
		}
		if part.FormName() != "file" {
			continue
		}
		return checkUpload(part)
	}
}

func checkUpload(part *multipart.Part) (upload, error) {
	data, err := io.ReadAll(io.LimitReader(part, MaxDocumentBytes+1))
	if err != nil {
		return upload{}, uploadReadError(err)
	}
	if len(data) > MaxDocumentBytes {
		return upload{}, errUploadTooLarge
	}
	if len(data) == 0 {
		return upload{}, fileError("The file is empty")
	}
	contentType := http.DetectContentType(data)
	if _, ok := documentTypes[contentType]; !ok {
		return upload{}, fileError("Upload a PDF, JPEG, PNG or WebP file")
	}
	return upload{data: data, fileName: cleanFileName(part.FileName(), contentType), contentType: contentType}, nil
}

// uploadReadError tells a body over the limit from a broken one.
func uploadReadError(err error) error {
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return errUploadTooLarge
	}
	return fileError("The upload didn't come through whole. Try again.")
}

// cleanFileName makes the name a file was uploaded with safe to keep and show:
// no folders, control or invisible formatting characters (such as
// right-to-left overrides that disguise an extension), at most
// maxFileNameRunes, and an extension that fits what the file is.
func cleanFileName(name, contentType string) string {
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

	exts := documentTypes[contentType]
	ext := path.Ext(name)
	lower := strings.ToLower(ext)
	base := name
	switch {
	case slices.Contains(exts, lower):
		base = strings.TrimSuffix(name, ext)
	case isDocumentExt(lower):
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

func isDocumentExt(ext string) bool {
	for _, exts := range documentTypes {
		if slices.Contains(exts, ext) {
			return true
		}
	}
	return false
}

// newStorageKey names a new file of the application. It is random, so a
// replacement never overwrites the file it replaces before its row is saved,
// and says nothing about the person or the file.
func newStorageKey(applicationID pgtype.UUID) (string, error) {
	random := make([]byte, 16)
	if _, err := rand.Read(random); err != nil {
		return "", err
	}
	return "admissions/applications/" + utils.UUIDText(applicationID) + "/" + hex.EncodeToString(random), nil
}

// RemoveDocument deletes the file uploaded for one of the round's documents.
// The stored file is queued for deletion by a trigger.
func (h *Handler) RemoveDocument(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, documentID, ok := documentPathIDs(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		if _, err := lockDocumentDraft(ctx, q, id, actor.ID, documentID); err != nil {
			return err
		}
		removed, err := q.DeleteApplicationDocument(ctx, db.DeleteApplicationDocumentParams{ApplicationID: id, RoundDocumentID: documentID})
		if err != nil {
			return err
		}
		if removed == 0 {
			return newRuleError(http.StatusNotFound, constants.NotFound, "No file is uploaded for this document")
		}
		return nil
	})
	if err != nil {
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application document removed", "application_id", utils.UUIDText(id), "document_id", utils.UUIDText(documentID))
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Document removed")
}

// GetDocumentLink returns a link to the file uploaded for one of the round's
// documents that works for a few minutes. Applicants can open their files at
// any stage, also after submitting.
func (h *Handler) GetDocumentLink(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, documentID, ok := documentPathIDs(c)
	if !ok || !h.filesAvailable(c) {
		return
	}
	row, err := h.Store.GetApplicantApplicationDocument(c.Request.Context(), db.GetApplicantApplicationDocumentParams{
		ApplicationID: id, ApplicantID: actor.ID, RoundDocumentID: documentID,
	})
	if err != nil {
		writeError(c, err, "No file is uploaded for this document")
		return
	}
	h.writeDocumentLink(c, row.StorageKey)
}

// writeDocumentLink answers with a short-lived link to the stored file.
func (h *Handler) writeDocumentLink(c *gin.Context, storageKey string) {
	expiresAt := time.Now().Add(downloadLinkTTL)
	url, err := h.Files.PrivateURL(storageKey, expiresAt)
	if err != nil {
		writeError(c, err, "")
		return
	}
	// The link is a credential while it lasts: keep it out of caches.
	c.Header("Cache-Control", "no-store")
	response.OK(c, http.StatusOK, "Document link", documentLink{URL: url, ExpiresAt: expiresAt.UTC().Truncate(time.Second)})
}
