package admissions

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/authz"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// DocumentPath is the route of one document of an application, relative to
// the API prefix. Its upload (PUT) sets its own body limit and timeout.
const DocumentPath = "/applications/:id/documents/:documentId"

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

// UploadDocument stores the file sent for one of the round's documents,
// replacing the one there. The application must be the caller's draft of a
// round that is open today. See package uploads for the checks and how a file
// whose row never gets saved is deleted.
func (h *Handler) UploadDocument(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, documentID, ok := documentPathIDs(c)
	if !ok || !uploads.Available(c, h.Files) {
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
	if !uploads.Enter(c, user) {
		return
	}
	defer uploads.Leave(user)

	file, err := uploads.Read(c)
	if err != nil {
		writeUploadError(c, err)
		return
	}
	key, err := uploads.Put(c, h.Files, h.Store, "admissions/applications/"+utils.UUIDText(id), file)
	if err != nil {
		writeUploadError(c, err)
		return
	}

	// The file is stored: save its row whatever happens to the request now.
	saveCtx, cancel := uploads.SaveContext(c)
	defer cancel()
	if err := h.Store.SaveDocument(saveCtx, id, actor.ID, documentID, key, file); err != nil {
		uploads.DeleteSoon(c, h.Store, key)
		writeError(c, err, "Application not found")
		return
	}
	rlog.Info(c, "application document uploaded", "application_id", utils.UUIDText(id),
		"document_id", utils.UUIDText(documentID), "content_type", file.ContentType, "size_bytes", len(file.Data))
	h.respondApplication(c, id, actor.ID, http.StatusOK, "Document uploaded")
}

// writeUploadError answers a failed upload: the file's own problem on the
// "file" field, 502 when storage failed, 500 for anything else.
func writeUploadError(c *gin.Context, err error) {
	if message, ok := uploads.Message(err); ok {
		writeError(c, fileError(message), "")
		return
	}
	if errors.Is(err, uploads.ErrStorage) {
		uploads.WriteStorageError(c)
		return
	}
	writeError(c, err, "")
}

// SaveDocument records the stored file for the document and takes its key off
// the deletion queue, in one transaction under the draft's locks: the file
// counts only once its row is in. A replaced file is queued by a trigger.
func (s *Store) SaveDocument(ctx context.Context, id, applicantID, documentID pgtype.UUID, key string, file uploads.File) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if _, err := lockDocumentDraft(ctx, q, id, applicantID, documentID); err != nil {
			return err
		}
		if err := q.UpsertApplicationDocument(ctx, db.UpsertApplicationDocumentParams{
			ApplicationID:   id,
			RoundDocumentID: documentID,
			StorageKey:      key,
			FileName:        file.Name,
			ContentType:     file.ContentType,
			SizeBytes:       file.Size(),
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
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	row, err := h.Store.GetApplicantApplicationDocument(c.Request.Context(), db.GetApplicantApplicationDocumentParams{
		ApplicationID: id, ApplicantID: actor.ID, RoundDocumentID: documentID,
	})
	if err != nil {
		writeError(c, err, "No file is uploaded for this document")
		return
	}
	uploads.WriteLink(c, h.Files, row.StorageKey)
}
