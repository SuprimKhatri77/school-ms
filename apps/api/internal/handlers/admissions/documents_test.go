package admissions

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/cloudinary"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

// Files as http.DetectContentType recognises them: only the first bytes count.
var (
	samplePDF  = []byte("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n")
	samplePNG  = []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01")
	sampleJPEG = []byte("\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01")
	sampleWebP = []byte("RIFF\x24\x00\x00\x00WEBPVP8 \x18\x00\x00\x00")
)

func documentPath(appID, documentID string) string {
	return applicationPath(appID) + "/documents/" + documentID
}

// multipartFile is a multipart/form-data body with one file part.
func multipartFile(field, fileName string, data []byte) (string, *bytes.Buffer) {
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	part, err := w.CreateFormFile(field, fileName)
	if err != nil {
		panic(err)
	}
	_, _ = part.Write(data)
	_ = w.Close()
	return w.FormDataContentType(), &body
}

func (e *testEnv) upload(user db.User, appID, documentID, fileName string, data []byte) result {
	e.t.Helper()
	contentType, body := multipartFile("file", fileName, data)
	return e.send(http.MethodPut, documentPath(appID, documentID), contentType, body, user)
}

// queued is when the stored file is due for deletion, or nil if it isn't queued.
func (e *testEnv) queued(key string) *time.Time {
	e.t.Helper()
	var due time.Time
	err := e.tx.QueryRow(context.Background(), "SELECT delete_after FROM stored_file_deletions WHERE storage_key = $1", key).Scan(&due)
	if err != nil {
		return nil
	}
	return &due
}

func (e *testEnv) storageKey(appID, documentID string) string {
	e.t.Helper()
	var key string
	require.NoError(e.t, e.tx.QueryRow(context.Background(),
		"SELECT storage_key FROM application_documents WHERE application_id = $1 AND round_document_id = $2",
		appID, documentID).Scan(&key))
	return key
}

func TestUploadDocument(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4340)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	documentID := round.Documents[0].ID

	t.Run("stores the file privately and lists it on the application", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		require.Len(t, app.Documents, 1)
		assert.Nil(t, app.Documents[0].File)

		res := e.upload(user, app.ID, documentID, "Birth certificate.pdf", samplePDF)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[applicationDetail](t, res)
		file := got.Documents[0].File
		require.NotNil(t, file)
		assert.Equal(t, "Birth certificate.pdf", file.FileName)
		assert.Equal(t, "application/pdf", file.ContentType)
		assert.Equal(t, int32(len(samplePDF)), file.SizeBytes)
		assert.WithinDuration(t, time.Now(), file.UploadedAt, time.Minute)
		assert.NotContains(t, res.Raw, "admissions/applications", "the storage key stays on the server")

		key := e.storageKey(app.ID, documentID)
		assert.True(t, strings.HasPrefix(key, "admissions/applications/"+app.ID+"/"), key)
		assert.Equal(t, samplePDF, e.files.stored[key])
		assert.Nil(t, e.queued(key), "a saved upload is taken off the deletion queue")
		assert.Contains(t, e.limiter.keys, "ratelimit:upload:user:"+utils.UUIDText(user.ID))
	})

	t.Run("a new upload replaces the file and queues the old one", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		requireStatus(t, e.upload(user, app.ID, documentID, "scan.png", samplePNG), http.StatusOK)
		old := e.storageKey(app.ID, documentID)

		res := e.upload(user, app.ID, documentID, "scan.jpg", sampleJPEG)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "scan.jpg", decodeData[applicationDetail](t, res).Documents[0].File.FileName)
		key := e.storageKey(app.ID, documentID)
		assert.NotEqual(t, old, key)
		due := e.queued(old)
		require.NotNil(t, due, "the replaced file is queued for deletion")
		assert.False(t, due.After(time.Now().Add(time.Second)), "and due now")
		assert.Nil(t, e.queued(key))
	})

	t.Run("checks the file by its content", func(t *testing.T) {
		e.files.stored = map[string][]byte{}
		user := e.user()
		app := e.start(user, round.ID)
		big := append(append([]byte{}, samplePDF...), bytes.Repeat([]byte{' '}, MaxDocumentBytes)...)
		for _, tc := range []struct {
			name, fileName string
			data           []byte
			message        string
		}{
			{"text named as a PDF", "notes.pdf", []byte("just some text"), "Upload a PDF, JPEG, PNG or WebP file"},
			{"HTML named as an image", "x.png", []byte("<html><script>alert(1)</script></html>"), "Upload a PDF, JPEG, PNG or WebP file"},
			{"a zip", "docs.zip", []byte("PK\x03\x04\x14\x00\x00\x00"), "Upload a PDF, JPEG, PNG or WebP file"},
			{"an empty file", "empty.pdf", nil, "The file is empty"},
			{"over 5 MB", "big.pdf", big, "The file is over 5 MB"},
		} {
			res := e.upload(user, app.ID, documentID, tc.fileName, tc.data)
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
			assert.Equal(t, map[string]string{"file": tc.message}, fieldErrorPaths(res), tc.name)
			assert.Equal(t, constants.ValidationFailed, res.Body.Errors[0].Code)
		}

		contentType, body := multipartFile("other", "a.pdf", samplePDF)
		res := e.send(http.MethodPut, documentPath(app.ID, documentID), contentType, body, user)
		assert.Equal(t, map[string]string{"file": "Choose a file to upload"}, fieldErrorPaths(res))
		res = e.call(http.MethodPut, documentPath(app.ID, documentID), map[string]any{"file": "x"}, user)
		assert.Equal(t, map[string]string{"file": "Send the file as multipart/form-data, in a field named file"}, fieldErrorPaths(res))

		assert.Empty(t, e.files.stored, "nothing refused reached storage")
	})

	t.Run("accepts each allowed format", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		for name, tc := range map[string]struct {
			data   []byte
			format string
		}{"a.pdf": {samplePDF, "pdf"}, "a.png": {samplePNG, "png"}, "a.jpeg": {sampleJPEG, "jpg"}, "a.webp": {sampleWebP, "webp"}} {
			res := e.upload(user, app.ID, documentID, name, tc.data)
			requireStatus(t, res, http.StatusOK)
			assert.Equal(t, name, decodeData[applicationDetail](t, res).Documents[0].File.FileName)
			assert.Equal(t, tc.format, e.files.formats[e.storageKey(app.ID, documentID)], "the store is told the format to check")
		}
	})

	t.Run("refuses a body over the route's limit before reading it", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		req := httptest.NewRequest(http.MethodPut, documentPath(app.ID, documentID), strings.NewReader("x"))
		req.ContentLength = MaxUploadBodyBytes + 1
		req.Header.Set("Content-Type", "multipart/form-data; boundary=x")
		req.Header.Set(testUserHeader, utils.UUIDText(user.ID))
		w := httptest.NewRecorder()
		e.router(e.tx).ServeHTTP(w, req)
		assert.Equal(t, http.StatusRequestEntityTooLarge, w.Code, w.Body.String())
	})

	t.Run("only the applicant's own draft of an open round, and a document on its form", func(t *testing.T) {
		e.files.stored = map[string][]byte{}
		user := e.user()
		app := e.start(user, round.ID)
		other := e.user()

		requireStatus(t, e.upload(other, app.ID, documentID, "a.pdf", samplePDF), http.StatusNotFound, constants.NotFound)
		requireStatus(t, e.upload(user, missingID, documentID, "a.pdf", samplePDF), http.StatusNotFound, constants.NotFound)
		res := e.upload(user, app.ID, missingID, "a.pdf", samplePDF)
		requireStatus(t, res, http.StatusNotFound, constants.NotFound)
		assert.Equal(t, "This document isn't on the application form", res.Body.Message)
		otherRound := e.openRound(admin, levels[0], year, nil)
		requireStatus(t, e.upload(user, app.ID, otherRound.Documents[0].ID, "a.pdf", samplePDF), http.StatusNotFound)
		requireStatus(t, e.upload(user, "nope", documentID, "a.pdf", samplePDF), http.StatusBadRequest)
		requireStatus(t, e.upload(user, app.ID, "nope", "a.pdf", samplePDF), http.StatusBadRequest)

		submitted := e.submitted(e.user(), round)
		requireStatus(t, e.upload(userByID(t, e, submitted.ID), submitted.ID, documentID, "a.pdf", samplePDF),
			http.StatusConflict, constants.ApplicationLocked)

		e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $2 WHERE id = $1", round.ID, e.day(-3))
		defer e.exec("UPDATE admission_rounds SET opens_on = $2, closes_on = $3 WHERE id = $1", round.ID, e.day(-1), e.day(10))
		requireStatus(t, e.upload(user, app.ID, documentID, "a.pdf", samplePDF), http.StatusConflict, constants.ApplicationLocked)
		assert.Len(t, e.files.stored, 1, "only the submitted application's file was stored")
	})

	t.Run("an application that changed during the upload isn't saved to", func(t *testing.T) {
		user := e.user()
		app := e.submitted(user, round)
		e.exec("UPDATE applications SET status = 'draft', submitted_at = NULL WHERE id = $1", app.ID)
		e.files.put = func() {
			e.exec("UPDATE applications SET status = 'submitted', submitted_at = NOW() WHERE id = $1", app.ID)
		}
		defer func() { e.files.put = nil }()
		requireStatus(t, e.upload(user, app.ID, documentID, "late.pdf", samplePDF), http.StatusConflict, constants.ApplicationLocked)
	})

	t.Run("a file storage refuses, or that fails, is queued for deletion now", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)

		e.files.putErr = fmt.Errorf("%w: Invalid PDF file type", cloudinary.ErrRejected)
		res := e.upload(user, app.ID, documentID, "broken.pdf", samplePDF)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "This file couldn't be read. Check it opens, or upload a different one.", fieldErrorPaths(res)["file"])

		e.files.putErr = errors.New("connection reset")
		requireStatus(t, e.upload(user, app.ID, documentID, "a.pdf", samplePDF), http.StatusBadGateway, constants.StorageUnavailable)
		e.files.putErr = nil
	})

	t.Run("without file storage, uploads and links answer 503", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		e.noFiles = true
		defer func() { e.noFiles = false }()
		requireStatus(t, e.upload(user, app.ID, documentID, "a.pdf", samplePDF), http.StatusServiceUnavailable, constants.StorageUnavailable)
		requireStatus(t, e.call(http.MethodGet, documentPath(app.ID, documentID)+"/link", nil, user), http.StatusServiceUnavailable)
	})

	t.Run("is rate limited per user", func(t *testing.T) {
		user := e.user()
		app := e.start(user, round.ID)
		e.limiter.refuse = true
		defer func() { e.limiter.refuse = false }()
		requireStatus(t, e.upload(user, app.ID, documentID, "a.pdf", samplePDF), http.StatusTooManyRequests)
	})
}

func TestRemoveDocument(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4350)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	documentID := round.Documents[0].ID

	user := e.user()
	app := e.start(user, round.ID)
	requireStatus(t, e.upload(user, app.ID, documentID, "a.pdf", samplePDF), http.StatusOK)
	key := e.storageKey(app.ID, documentID)

	requireStatus(t, e.call(http.MethodDelete, documentPath(app.ID, documentID), nil, e.user()), http.StatusNotFound)

	res := e.call(http.MethodDelete, documentPath(app.ID, documentID), nil, user)
	requireStatus(t, res, http.StatusOK)
	assert.Nil(t, decodeData[applicationDetail](t, res).Documents[0].File)
	assert.NotNil(t, e.queued(key), "the removed file is queued for deletion")

	res = e.call(http.MethodDelete, documentPath(app.ID, documentID), nil, user)
	requireStatus(t, res, http.StatusNotFound, constants.NotFound)
	assert.Equal(t, "No file is uploaded for this document", res.Body.Message)
}

func TestDocumentLink(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4360)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	documentID := round.Documents[0].ID

	user := e.user()
	app := e.submitted(user, round)
	key := e.storageKey(app.ID, documentID)

	res := e.call(http.MethodGet, documentPath(app.ID, documentID)+"/link", nil, user)
	requireStatus(t, res, http.StatusOK)
	link := decodeData[documentLink](t, res)
	assert.True(t, strings.HasPrefix(link.URL, "https://files.example.test/"+key+"?"), link.URL)
	assert.WithinDuration(t, time.Now().Add(downloadLinkTTL), link.ExpiresAt, 2*time.Second)

	requireStatus(t, e.call(http.MethodGet, documentPath(app.ID, documentID)+"/link", nil, e.user()), http.StatusNotFound)
	requireStatus(t, e.call(http.MethodGet, documentPath(app.ID, missingID)+"/link", nil, user), http.StatusNotFound)
}

func TestSubmitNeedsRequiredDocuments(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4370)
	_, levels := e.program("year", 1)
	round := e.createRound(admin, e.roundBody(levels[0], year, map[string]any{"opens_on": e.day(-1), "closes_on": e.day(10)}))
	requireStatus(t, e.call(http.MethodPut, roundPath(round.ID)+"/form", formBody(nil, []map[string]any{
		{"name": "Birth certificate", "required": true},
		{"name": "Photo", "required": false},
	}), admin), http.StatusOK)
	requireStatus(t, e.call(http.MethodPost, roundPath(round.ID)+"/publish", nil, admin), http.StatusOK)
	round = decodeData[roundDetail](t, e.call(http.MethodGet, roundPath(round.ID), nil, admin))
	birth, photo := round.Documents[0].ID, round.Documents[1].ID

	user := e.user()
	app := e.start(user, round.ID)
	requireStatus(t, e.save(user, app.ID, basics(map[string]any{})), http.StatusOK)

	res := e.submit(user, app.ID)
	requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	assert.Equal(t, map[string]string{"documents." + birth: "Birth certificate is required"}, fieldErrorPaths(res),
		"only the required document is asked for")

	requireStatus(t, e.upload(user, app.ID, birth, "birth.pdf", samplePDF), http.StatusOK)
	requireStatus(t, e.submit(user, app.ID), http.StatusOK)
	_ = photo
}

func TestStoredFilesQueuedWhenRowsGo(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4380)
	_, levels := e.program("year", 1)

	t.Run("deleting a draft queues its files", func(t *testing.T) {
		round := e.openRound(admin, levels[0], year, standardFields())
		user := e.user()
		app := e.start(user, round.ID)
		requireStatus(t, e.upload(user, app.ID, round.Documents[0].ID, "a.pdf", samplePDF), http.StatusOK)
		key := e.storageKey(app.ID, round.Documents[0].ID)

		requireStatus(t, e.call(http.MethodDelete, applicationPath(app.ID), nil, user), http.StatusOK)
		assert.NotNil(t, e.queued(key))
	})

	t.Run("taking a document off the form queues the files uploaded for it", func(t *testing.T) {
		round := e.openRound(admin, levels[0], year, standardFields())
		user := e.user()
		app := e.start(user, round.ID)
		requireStatus(t, e.upload(user, app.ID, round.Documents[0].ID, "a.pdf", samplePDF), http.StatusOK)
		key := e.storageKey(app.ID, round.Documents[0].ID)

		requireStatus(t, e.call(http.MethodPut, roundPath(round.ID)+"/form", formBody(nil, nil), admin), http.StatusOK)
		assert.NotNil(t, e.queued(key))
		assert.Equal(t, 0, e.count("SELECT count(*) FROM application_documents WHERE application_id = $1", app.ID))
	})
}

func TestDeletionQueueSparesFilesInUse(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user(constants.RoleAdmin)
	year := e.year(4390)
	_, levels := e.program("year", 1)
	round := e.openRound(admin, levels[0], year, standardFields())
	user := e.user()
	app := e.start(user, round.ID)
	requireStatus(t, e.upload(user, app.ID, round.Documents[0].ID, "a.pdf", samplePDF), http.StatusOK)
	key := e.storageKey(app.ID, round.Documents[0].ID)
	ctx := context.Background()

	// A save that committed although the request saw an error.
	require.NoError(t, e.q.QueueUnsavedUploadDeletion(ctx, key))
	assert.Nil(t, e.queued(key), "a file a row points to isn't queued")
	require.NoError(t, e.q.QueueUnsavedUploadDeletion(ctx, "admissions/applications/unsaved"))
	assert.NotNil(t, e.queued("admissions/applications/unsaved"), "an unsaved upload is")

	// Queued by some other path all the same: the job still won't take it.
	e.exec("INSERT INTO stored_file_deletions (storage_key, delete_after) VALUES ($1, NOW() - interval '1 minute')", key)
	claimed, err := e.q.ClaimDueStoredFileDeletions(ctx, 1000)
	require.NoError(t, err)
	assert.NotContains(t, claimed, key)
	assert.Contains(t, claimed, "admissions/applications/unsaved")
}

func TestUploadGate(t *testing.T) {
	g := newUploadGate()
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	for range maxUploadsPerUser {
		require.True(t, g.enter(c, "a"))
	}
	w := httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	assert.False(t, g.enter(c, "a"), "one account's uploads are capped")
	assert.Equal(t, http.StatusTooManyRequests, w.Code)
	g.leave("a")
	c, _ = gin.CreateTestContext(httptest.NewRecorder())
	assert.True(t, g.enter(c, "a"), "a finished upload frees its place")

	for i := maxUploadsPerUser; i < maxUploadsInFlight; i++ {
		c, _ = gin.CreateTestContext(httptest.NewRecorder())
		require.True(t, g.enter(c, fmt.Sprintf("user-%d", i)))
	}
	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	assert.False(t, g.enter(c, "someone else"), "and so are all of the process's")
	assert.Equal(t, http.StatusServiceUnavailable, w.Code)
}

func TestCleanFileName(t *testing.T) {
	long := strings.Repeat("a", 300) + ".pdf"
	for _, tc := range []struct{ name, contentType, want string }{
		{"Birth certificate.pdf", "application/pdf", "Birth certificate.pdf"},
		{`C:\Users\sam\Desktop\scan.PDF`, "application/pdf", "scan.PDF"},
		{"../../etc/passwd", "application/pdf", "passwd.pdf"},
		{"photo.pdf", "image/png", "photo.png"},
		{"photo.jpeg", "image/jpeg", "photo.jpeg"},
		{"report.exe", "application/pdf", "report.exe.pdf"},
		{"invoice\u202Efdp.exe", "application/pdf", "invoicefdp.exe.pdf"},
		{"tab\tand\nnewline.pdf", "application/pdf", "tab and newline.pdf"},
		{"", "image/webp", "document.webp"},
		{"   .pdf", "application/pdf", "document.pdf"},
		{"bad\xffutf8.png", "image/png", "badutf8.png"},
		{long, "application/pdf", strings.Repeat("a", 196) + ".pdf"},
	} {
		assert.Equal(t, tc.want, cleanFileName(tc.name, tc.contentType), "%q", tc.name)
	}
}

// userByID is the applicant of an application.
func userByID(t *testing.T, e *testEnv, appID string) db.User {
	t.Helper()
	var user db.User
	require.NoError(t, e.tx.QueryRow(context.Background(),
		"SELECT u.id, u.roles FROM users u JOIN applications a ON a.applicant_id = u.id WHERE a.id = $1", appID).
		Scan(&user.ID, &user.Roles))
	return user
}
