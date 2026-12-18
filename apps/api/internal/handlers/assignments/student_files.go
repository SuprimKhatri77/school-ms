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
)

// checkSubmissionRoom locks the student's work, refuses unless it can be
// changed and has room for another file, and returns the submission's ID.
// With ensure it creates the work first; without, work that doesn't exist yet
// passes when the window isn't closed, and the ID is empty: the check before
// an upload doesn't create the work, so an upload that fails leaves nothing.
func checkSubmissionRoom(ctx context.Context, q *db.Queries, id, studentID pgtype.UUID, ensure bool) (pgtype.UUID, error) {
	w, err := lockWork(ctx, q, id, studentID, ensure)
	if err != nil {
		return pgtype.UUID{}, err
	}
	if err := w.canChange(); err != nil {
		return pgtype.UUID{}, err
	}
	if !w.exists {
		return pgtype.UUID{}, nil
	}
	count, err := q.CountSubmissionFiles(ctx, w.id)
	if err != nil {
		return pgtype.UUID{}, err
	}
	if count >= maxSubmissionFiles {
		return pgtype.UUID{}, fieldError("file", "You can add up to 5 files")
	}
	return w.id, nil
}

// UploadSubmissionFile adds the file sent in the multipart field "file" to the
// student's work. See package uploads for the checks and how a file whose row
// never gets saved is deleted.
func (h *Handler) UploadSubmissionFile(c *gin.Context) {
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
	// Refuse before taking in the file when the work can't take it. The
	// submission row is created here: its ID is part of the file's key.
	if err := database.InTx(ctx, h.Store.conn, func(q *db.Queries) error {
		_, err := checkSubmissionRoom(ctx, q, id, actor.ID, false)
		return err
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
	// Under the assignment: the work may not exist until the file is saved.
	key, err := uploads.Put(c, h.Files, h.Store, "submissions/"+utils.UUIDText(id), file)
	if err != nil {
		writeUploadError(c, err)
		return
	}

	// The file is stored: save its row whatever happens to the request now.
	saveCtx, cancel := uploads.SaveContext(c)
	defer cancel()
	if err := h.Store.saveSubmissionFile(saveCtx, id, actor.ID, key, file); err != nil {
		uploads.DeleteSoon(c, h.Store, key)
		writeError(c, err, assignmentNotFound)
		return
	}
	rlog.Info(c, "submission file uploaded", "assignment_id", utils.UUIDText(id),
		"content_type", file.ContentType, "size_bytes", len(file.Data))
	h.respondStudent(c, id, actor.ID, http.StatusCreated, "File uploaded")
}

// saveSubmissionFile records the stored file and takes its key off the
// deletion queue, in one transaction under the work's locks.
func (s *Store) saveSubmissionFile(ctx context.Context, id, studentID pgtype.UUID, key string, file uploads.File) error {
	return database.InTx(ctx, s.conn, func(q *db.Queries) error {
		submissionID, err := checkSubmissionRoom(ctx, q, id, studentID, true)
		if err != nil {
			return err
		}
		if _, err := q.InsertSubmissionFile(ctx, db.InsertSubmissionFileParams{
			SubmissionID: submissionID,
			StorageKey:   key,
			FileName:     file.Name,
			ContentType:  file.ContentType,
			SizeBytes:    file.Size(),
		}); err != nil {
			return err
		}
		return q.UnqueueStoredFileDeletion(ctx, key)
	})
}

// RemoveSubmissionFile removes a file from the student's work. The stored file
// is queued for deletion by a trigger.
func (h *Handler) RemoveSubmissionFile(c *gin.Context) {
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
		w, err := lockWork(ctx, q, id, actor.ID, false)
		if err != nil {
			return err
		}
		if !w.exists {
			return newRuleError(http.StatusNotFound, constants.NotFound, fileNotFound)
		}
		if err := w.canChange(); err != nil {
			return err
		}
		removed, err := q.DeleteSubmissionFile(ctx, db.DeleteSubmissionFileParams{ID: fileID, SubmissionID: w.id})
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
	rlog.Info(c, "submission file removed", "assignment_id", utils.UUIDText(id), "file_id", utils.UUIDText(fileID))
	h.respondStudent(c, id, actor.ID, http.StatusOK, "File removed")
}

// GetMyAssignmentFileLink returns a link to one of the teacher's files on the
// assignment that works for a few minutes.
func (h *Handler) GetMyAssignmentFileLink(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, fileID, ok := pathFileIDs(c)
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	ctx := c.Request.Context()
	if _, err := h.Store.GetStudentAssignment(ctx, db.GetStudentAssignmentParams{ID: id, StudentID: actor.ID}); err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	row, err := h.Store.GetAssignmentFile(ctx, db.GetAssignmentFileParams{ID: fileID, AssignmentID: id})
	if err != nil {
		writeError(c, err, fileNotFound)
		return
	}
	uploads.WriteLink(c, h.Files, row.StorageKey)
}

// GetMySubmissionFileLink returns a link to one of the student's own files
// that works for a few minutes.
func (h *Handler) GetMySubmissionFileLink(c *gin.Context) {
	actor, ok := authz.FromContext(c)
	if !ok {
		return
	}
	id, fileID, ok := pathFileIDs(c)
	if !ok || !uploads.Available(c, h.Files) {
		return
	}
	ctx := c.Request.Context()
	if _, err := h.Store.GetStudentAssignment(ctx, db.GetStudentAssignmentParams{ID: id, StudentID: actor.ID}); err != nil {
		writeError(c, err, assignmentNotFound)
		return
	}
	sub, err := h.Store.GetSubmission(ctx, db.GetSubmissionParams{AssignmentID: id, StudentID: actor.ID})
	if err != nil {
		writeError(c, err, fileNotFound)
		return
	}
	row, err := h.Store.GetSubmissionFile(ctx, db.GetSubmissionFileParams{ID: fileID, SubmissionID: sub.ID})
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
