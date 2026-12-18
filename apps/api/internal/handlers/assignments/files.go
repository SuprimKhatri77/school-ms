package assignments

import (
	"context"
	"errors"
	"net/http"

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

// maxFiles is how many files an assignment can have.
const maxFiles = 10

// fileNotFound is what a missing file answers.
const fileNotFound = "File not found"

// pathFileIDs reads the assignment and file IDs, answering 400 if either isn't
// a UUID.
func pathFileIDs(c *gin.Context) (id, fileID pgtype.UUID, ok bool) {
	if id, ok = pathID(c); !ok {
		return
	}
	fileID, ok = validator.ParamUUID(c, "fileId")
	return
}

// checkRoom locks the assignment, checks the caller teaches its course, and
// refuses when it already has maxFiles files.
func checkRoom(ctx context.Context, q *db.Queries, id, userID pgtype.UUID) error {
	if _, err := lockAssignment(ctx, q, id, userID); err != nil {
		return err
	}
	count, err := q.CountAssignmentFiles(ctx, id)
	if err != nil {
		return err
	}
	if count >= maxFiles {
		return fieldError("file", "An assignment can have up to 10 files")
	}
	return nil
}

// UploadFile attaches the file sent in the multipart field "file" to the
// assignment. See package uploads for the checks and how a file whose row
// never gets saved is deleted.
func (h *Handler) UploadFile(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	if !ratelimit.Check(c, h.Limiter, ratelimit.UploadPerUser, utils.UUIDText(actor.ID)) {
		return
	}

	ctx := c.Request.Context()
	// Refuse before taking in the file when it isn't the caller's or is full.
	if err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		return checkRoom(ctx, q, id, actor.ID)
	}); err != nil {
		writeError(c, err, assignmentNotFound)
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
	key, err := uploads.Put(c, h.Files, h.Store, "assignments/"+utils.UUIDText(id), file)
	if err != nil {
		writeUploadError(c, err)
		return
	}

	// The file is stored: save its row whatever happens to the request now.
	saveCtx, cancel := uploads.SaveContext(c)
	defer cancel()
	if err := h.Store.saveFile(saveCtx, id, actor.ID, key, file); err != nil {
		uploads.DeleteSoon(c, h.Store, key)
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "assignment file uploaded", "assignment_id", utils.UUIDText(id),
		"content_type", file.ContentType, "size_bytes", len(file.Data))
	h.respond(c, id, actor.ID, http.StatusCreated, "File uploaded")
}

// writeUploadError answers a failed upload: the file's own problem on the
// "file" field, 502 when storage failed, 500 for anything else.
func writeUploadError(c *gin.Context, err error) {
	if message, ok := uploads.Message(err); ok {
		writeError(c, fieldError("file", message), "")
		return
	}
	if errors.Is(err, uploads.ErrStorage) {
		uploads.WriteStorageError(c)
		return
	}
	writeError(c, err, "")
}

// saveFile records the stored file and takes its key off the deletion queue,
// in one transaction under the assignment's lock: the file counts only once
// its row is in.
func (s *Store) saveFile(ctx context.Context, id, userID pgtype.UUID, key string, file uploads.File) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		if err := checkRoom(ctx, q, id, userID); err != nil {
			return err
		}
		if _, err := q.InsertAssignmentFile(ctx, db.InsertAssignmentFileParams{
			AssignmentID: id,
			StorageKey:   key,
			FileName:     file.Name,
			ContentType:  file.ContentType,
			SizeBytes:    file.Size(),
			UploadedBy:   userID,
		}); err != nil {
			return err
		}
		return q.UnqueueStoredFileDeletion(ctx, key)
	})
}

// RemoveFile detaches a file from the assignment. The stored file is queued
// for deletion by a trigger.
func (h *Handler) RemoveFile(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, fileID, ok := pathFileIDs(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		if _, err := lockAssignment(ctx, q, id, actor.ID); err != nil {
			return err
		}
		removed, err := q.DeleteAssignmentFile(ctx, db.DeleteAssignmentFileParams{ID: fileID, AssignmentID: id})
		if err != nil {
			return err
		}
		if removed == 0 {
			return newRuleError(http.StatusNotFound, constants.NotFound, fileNotFound)
		}
		return nil
	})
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "assignment file removed", "assignment_id", utils.UUIDText(id), "file_id", utils.UUIDText(fileID))
	h.respond(c, id, actor.ID, http.StatusOK, "File removed")
}

// GetFileLink returns a link to one of the assignment's files that works for a
// few minutes.
func (h *Handler) GetFileLink(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, fileID, ok := pathFileIDs(c)
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	ctx := c.Request.Context()
	assignment, err := h.Store.GetAssignment(ctx, id)
	if err == nil {
		err = requireCourse(ctx, h.Store.Queries, assignment.CourseID, actor.ID, assignmentNotFound)
	}
	if err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	row, err := h.Store.GetAssignmentFile(ctx, db.GetAssignmentFileParams{ID: fileID, AssignmentID: id})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeNotFound(c, fileNotFound)
			return
		}
		writeError(c, err, fileNotFound)
		return
	}
	uploads.WriteLink(c, h.Files, row.StorageKey)
}
