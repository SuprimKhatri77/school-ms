package assignments

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

func myURL(id string) string { return "/student/assignments/" + id }

// published is a published assignment of the fixture's course.
func (e *testEnv) published(f fixture, changes map[string]any) teacherAssignment {
	e.t.Helper()
	a := e.create(f, f.Teacher, changes)
	requireStatus(e.t, e.call(http.MethodPost, assignmentURL(a.ID)+"/publish", nil, f.Teacher), http.StatusOK)
	return a
}

// setTimes moves the assignment's due time (and late cutoff) relative to now,
// as SQL intervals such as "-1 hour". A null cutoff is "".
func (e *testEnv) setTimes(id, due, lateUntil string) {
	e.t.Helper()
	q := "UPDATE assignments SET due_at = NOW() + $2::interval, late_until = CASE WHEN $3 = '' THEN NULL ELSE NOW() + $3::interval END WHERE id = $1"
	_, err := e.tx.Exec(context.Background(), q, id, due, lateUntil)
	require.NoError(e.t, err)
}

func (e *testEnv) mark(id string, student db.User, column string) {
	e.t.Helper()
	q := "UPDATE assignment_submissions SET graded_at = NOW()"
	if column == "returned_at" {
		q += ", returned_at = NOW()"
	}
	_, err := e.tx.Exec(context.Background(), q+" WHERE assignment_id = $1 AND student_id = $2", id, student.ID)
	require.NoError(e.t, err)
}

func (e *testEnv) mine(student db.User, id string) studentAssignment {
	e.t.Helper()
	res := e.call(http.MethodGet, myURL(id), nil, student)
	requireStatus(e.t, res, http.StatusOK)
	return decodeData[studentAssignment](e.t, res)
}

func (e *testEnv) saveText(student db.User, id, body string) result {
	return e.call(http.MethodPut, myURL(id)+"/submission", map[string]any{"body": body}, student)
}

func (e *testEnv) post(student db.User, path string) result {
	return e.call(http.MethodPost, path, nil, student)
}

func (e *testEnv) uploadMine(student db.User, id string, data []byte) result {
	contentType, body := multipartFile("file", "work.pdf", data)
	return e.send(http.MethodPost, myURL(id)+"/submission/files", contentType, body, student)
}

func requireLocked(t *testing.T, res result, message string) {
	t.Helper()
	requireStatus(t, res, http.StatusConflict, constants.SubmissionLocked)
	assert.Equal(t, message, res.Body.Message)
}

func TestStudentVisibility(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	stranger := e.user(constants.RoleStudent)

	draft := e.create(f, f.Teacher, map[string]any{"title": "Draft"})
	later := e.published(f, map[string]any{"title": "Later", "due_on": "2026-12-30"})
	sooner := e.published(f, map[string]any{"title": "Sooner", "due_on": "2026-12-22"})

	t.Run("a draft is hidden", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, myURL(draft.ID), nil, f.Student), http.StatusNotFound)
		res := e.saveText(f.Student, draft.ID, "x")
		requireStatus(t, res, http.StatusNotFound, constants.NotFound)
		assert.Equal(t, "Assignment not found", res.Body.Message)
	})
	t.Run("a student of another section and a missing id get 404", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, myURL(later.ID), nil, stranger), http.StatusNotFound)
		requireStatus(t, e.saveText(stranger, later.ID, "x"), http.StatusNotFound)
		requireStatus(t, e.post(stranger, myURL(later.ID)+"/submission/submit"), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, myURL(missingID), nil, f.Student), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, myURL("nope"), nil, f.Student), http.StatusBadRequest)
	})
	t.Run("the list holds published assignments, soonest due first", func(t *testing.T) {
		res := e.call(http.MethodGet, "/student/assignments", nil, f.Student)
		requireStatus(t, res, http.StatusOK)
		list := decodeData[[]studentSummary](t, res)
		require.Len(t, list, 2)
		assert.Equal(t, []string{sooner.ID, later.ID}, []string{list[0].ID, list[1].ID})
		assert.Equal(t, statusNone, list[0].Status)
		assert.Equal(t, windowOpen, list[0].Window)
		assert.Nil(t, list[0].SubmittedAt)
		assert.Contains(t, res.Raw, `"submitted_at":null`)
		assert.Contains(t, res.Raw, `"points":null`)

		empty := decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, stranger))
		assert.Empty(t, empty)
		assert.Contains(t, e.call(http.MethodGet, "/student/assignments", nil, stranger).Raw, `"data":[]`)
	})
	t.Run("a withdrawn enrollment hides everything", func(t *testing.T) {
		_, err := e.tx.Exec(context.Background(),
			"UPDATE enrollments SET status = 'withdrawn', ended_on = enrolled_on WHERE student_id = $1", f.Student.ID)
		require.NoError(t, err)
		requireStatus(t, e.call(http.MethodGet, myURL(later.ID), nil, f.Student), http.StatusNotFound)
		requireStatus(t, e.saveText(f.Student, later.ID, "x"), http.StatusNotFound)
		assert.Empty(t, decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, f.Student)))
	})
}

func TestStudentSubmitFlow(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, nil)

	t.Run("a fresh view has no work", func(t *testing.T) {
		got := e.mine(f.Student, a.ID)
		assert.Equal(t, statusNone, got.Submission.Status)
		assert.True(t, got.Submission.CanEdit)
		assert.False(t, got.Submission.CanSubmit)
		assert.False(t, got.Submission.CanUnsubmit)
		assert.Equal(t, "Essay on rivers", got.Title)
		assert.Equal(t, windowOpen, got.Window)
	})
	t.Run("handing in nothing is refused", func(t *testing.T) {
		res := e.post(f.Student, myURL(a.ID)+"/submission/submit")
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, msgNothingToAdd, fieldErrorPaths(res)["body"])
		e.saveText(f.Student, a.ID, "   ")
		res = e.post(f.Student, myURL(a.ID)+"/submission/submit")
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	})
	t.Run("saving checks the body", func(t *testing.T) {
		res := e.call(http.MethodPut, myURL(a.ID)+"/submission", map[string]any{}, f.Student)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		long := make([]byte, 20001)
		for i := range long {
			long[i] = 'a'
		}
		res = e.saveText(f.Student, a.ID, string(long))
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Contains(t, fieldErrorPaths(res), "body")
	})
	t.Run("saving creates a trimmed draft", func(t *testing.T) {
		res := e.saveText(f.Student, a.ID, "  my answer \n")
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Saved", res.Body.Message)
		got := decodeData[studentAssignment](t, res).Submission
		assert.Equal(t, statusDraft, got.Status)
		assert.Equal(t, "my answer", got.Body)
		assert.True(t, got.CanEdit)
		assert.True(t, got.CanSubmit)
		assert.False(t, got.CanUnsubmit)
		assert.Equal(t, statusDraft, decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, f.Student))[0].Status)
	})
	t.Run("handing in sets the time and locks the work", func(t *testing.T) {
		res := e.post(f.Student, myURL(a.ID)+"/submission/submit")
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Handed in", res.Body.Message)
		got := decodeData[studentAssignment](t, res).Submission
		assert.Equal(t, statusSubmitted, got.Status)
		require.NotNil(t, got.SubmittedAt)
		assert.False(t, got.Late)
		assert.False(t, got.CanEdit)
		assert.False(t, got.CanSubmit)
		assert.True(t, got.CanUnsubmit)

		requireLocked(t, e.saveText(f.Student, a.ID, "changed"), msgHandedIn)
		requireLocked(t, e.uploadMine(f.Student, a.ID, samplePDF), msgHandedIn)
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), msgAlreadyIn)
		// The teacher's counts see it.
		list := decodeData[[]assignmentSummary](t, e.call(http.MethodGet, courseURL(f.CourseID)+"/assignments", nil, f.Teacher))
		assert.EqualValues(t, 1, list[0].SubmittedCount)
	})
	t.Run("taking it back before the due time allows another go", func(t *testing.T) {
		res := e.post(f.Student, myURL(a.ID)+"/submission/unsubmit")
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Taken back", res.Body.Message)
		got := decodeData[studentAssignment](t, res).Submission
		assert.Equal(t, statusDraft, got.Status)
		assert.Nil(t, got.SubmittedAt)
		assert.Equal(t, "my answer", got.Body)

		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/unsubmit"), msgNotHandedIn)
		requireStatus(t, e.saveText(f.Student, a.ID, "second try"), http.StatusOK)
		got = decodeData[studentAssignment](t, e.post(f.Student, myURL(a.ID)+"/submission/submit")).Submission
		assert.Equal(t, statusSubmitted, got.Status)
		assert.Equal(t, "second try", got.Body)
	})
	t.Run("unsubmit without any work says it isn't handed in", func(t *testing.T) {
		other := e.published(f, nil)
		requireLocked(t, e.post(f.Student, myURL(other.ID)+"/submission/unsubmit"), msgNotHandedIn)
	})
	t.Run("a teacher can no longer unpublish it", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPost, assignmentURL(a.ID)+"/unpublish", nil, f.Teacher), http.StatusConflict, constants.InUse)
	})
}

func TestStudentDueTime(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()

	t.Run("after the due time with no late work, edits and hand-in are refused", func(t *testing.T) {
		a := e.published(f, nil)
		requireStatus(t, e.saveText(f.Student, a.ID, "draft"), http.StatusOK)
		e.setTimes(a.ID, "-1 hour", "")
		got := e.mine(f.Student, a.ID)
		assert.Equal(t, windowClosed, got.Window)
		assert.False(t, got.Submission.CanEdit)
		assert.False(t, got.Submission.CanSubmit)
		requireLocked(t, e.saveText(f.Student, a.ID, "more"), msgClosed)
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), msgClosed)
		requireLocked(t, e.uploadMine(f.Student, a.ID, samplePDF), msgClosed)
	})
	t.Run("handed in work can't be taken back after the due time", func(t *testing.T) {
		a := e.published(f, nil)
		e.saveText(f.Student, a.ID, "done")
		requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)
		e.setTimes(a.ID, "-1 hour", "")
		got := e.mine(f.Student, a.ID)
		assert.Equal(t, statusSubmitted, got.Submission.Status)
		assert.False(t, got.Submission.CanUnsubmit)
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/unsubmit"), msgNoUnsubmit)
	})
	t.Run("accepted late work can be handed in, then not taken back", func(t *testing.T) {
		a := e.published(f, map[string]any{"late_policy": "accept"})
		e.saveText(f.Student, a.ID, "late answer")
		e.setTimes(a.ID, "-1 hour", "")
		got := e.mine(f.Student, a.ID)
		assert.Equal(t, "late", got.Window)
		assert.True(t, got.Submission.CanEdit)

		res := e.post(f.Student, myURL(a.ID)+"/submission/submit")
		requireStatus(t, res, http.StatusOK)
		sub := decodeData[studentAssignment](t, res).Submission
		assert.Equal(t, statusSubmitted, sub.Status)
		assert.True(t, sub.Late)
		assert.False(t, sub.CanUnsubmit)
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/unsubmit"), msgNoUnsubmit)

		list := decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, f.Student))
		for _, s := range list {
			if s.ID == a.ID {
				assert.True(t, s.Late)
				assert.Equal(t, "late", s.Window)
			}
		}
	})
	t.Run("once the late cutoff has passed the window is closed", func(t *testing.T) {
		a := e.published(f, map[string]any{"late_policy": "accept"})
		e.saveText(f.Student, a.ID, "x")
		e.setTimes(a.ID, "-2 hours", "-1 hour")
		assert.Equal(t, windowClosed, e.mine(f.Student, a.ID).Window)
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), msgClosed)

		e.setTimes(a.ID, "-2 hours", "1 hour")
		assert.Equal(t, "late", e.mine(f.Student, a.ID).Window)
		requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)
	})
}

func TestStudentMarking(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, nil)
	e.saveText(f.Student, a.ID, "answer")
	requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)

	t.Run("graded work looks handed in, shows no grade, and can't change", func(t *testing.T) {
		e.mark(a.ID, f.Student, "graded_at")
		res := e.call(http.MethodGet, myURL(a.ID), nil, f.Student)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[studentAssignment](t, res).Submission
		assert.Equal(t, statusSubmitted, got.Status)
		assert.False(t, got.CanEdit)
		assert.False(t, got.CanUnsubmit)
		for _, leak := range []string{"graded", "score", "feedback"} {
			assert.NotContains(t, res.Raw, leak)
		}
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/unsubmit"), msgMarking)
		requireLocked(t, e.saveText(f.Student, a.ID, "new"), msgMarking)
		requireLocked(t, e.uploadMine(f.Student, a.ID, samplePDF), msgMarking)
		requireLocked(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), msgMarking)
	})
	t.Run("returned work shows as returned", func(t *testing.T) {
		e.mark(a.ID, f.Student, "returned_at")
		assert.Equal(t, statusReturned, e.mine(f.Student, a.ID).Submission.Status)
		list := decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, f.Student))
		assert.Equal(t, statusReturned, list[0].Status)
		requireLocked(t, e.saveText(f.Student, a.ID, "new"), msgMarking)
	})
}

func TestStudentFiles(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, nil)
	e.uploadFile(f.Teacher, a.ID, "brief.pdf", samplePDF)
	other := e.user(constants.RoleStudent)
	// Enrol a second student in the same section.
	_, err := e.tx.Exec(context.Background(),
		`INSERT INTO enrollments (student_id, section_id, enrolled_on)
		 SELECT $1, section_id, enrolled_on FROM enrollments WHERE student_id = $2`, other.ID, f.Student.ID)
	require.NoError(t, err)

	t.Run("upload creates the work, keeps the file and takes its key off the queue", func(t *testing.T) {
		res := e.uploadMine(f.Student, a.ID, samplePDF)
		requireStatus(t, res, http.StatusCreated)
		got := decodeData[studentAssignment](t, res).Submission
		assert.Equal(t, statusDraft, got.Status)
		require.Len(t, got.Files, 1)
		assert.True(t, got.CanSubmit, "a file alone is enough")

		var key, submissionID string
		require.NoError(t, e.tx.QueryRow(context.Background(),
			`SELECT f.storage_key, f.submission_id::text FROM submission_files f
			 JOIN assignment_submissions s ON s.id = f.submission_id
			 WHERE s.assignment_id = $1 AND s.student_id = $2`, a.ID, f.Student.ID).Scan(&key, &submissionID))
		assert.Contains(t, key, "submissions/"+a.ID+"/")
		assert.Contains(t, e.files.stored, key)
		assert.Nil(t, e.queued(key))
	})
	t.Run("a file alone can be handed in", func(t *testing.T) {
		requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)
		requireLocked(t, e.uploadMine(f.Student, a.ID, samplePDF), msgHandedIn)
		requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/unsubmit"), http.StatusOK)
	})
	t.Run("at most five files", func(t *testing.T) {
		for range 4 {
			requireStatus(t, e.uploadMine(f.Student, a.ID, samplePDF), http.StatusCreated)
		}
		res := e.uploadMine(f.Student, a.ID, samplePDF)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "You can add up to 5 files", fieldErrorPaths(res)["file"])
		assert.Len(t, e.mine(f.Student, a.ID).Submission.Files, 5)
	})
	t.Run("links are for the student's own files and the teacher's", func(t *testing.T) {
		mine := e.mine(f.Student, a.ID)
		own := mine.Submission.Files[0].ID
		res := e.call(http.MethodGet, myURL(a.ID)+"/submission/files/"+own+"/link", nil, f.Student)
		requireStatus(t, res, http.StatusOK)
		assert.Contains(t, res.Raw, "files.example.test/submissions/")

		res = e.call(http.MethodGet, myURL(a.ID)+"/files/"+mine.Files[0].ID+"/link", nil, f.Student)
		requireStatus(t, res, http.StatusOK)
		assert.Contains(t, res.Raw, "files.example.test/assignments/")

		// Another student's file, a teacher's file id on the submission route and the reverse, and a teacher on the student route: 404.
		requireStatus(t, e.call(http.MethodGet, myURL(a.ID)+"/submission/files/"+own+"/link", nil, other), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, myURL(a.ID)+"/submission/files/"+mine.Files[0].ID+"/link", nil, f.Student), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, myURL(a.ID)+"/files/"+own+"/link", nil, f.Student), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, myURL(a.ID)+"/files/"+mine.Files[0].ID+"/link", nil, f.Teacher), http.StatusNotFound)
	})
	t.Run("another student can't remove it, and the owner can", func(t *testing.T) {
		own := e.mine(f.Student, a.ID).Submission.Files[0].ID
		requireStatus(t, e.call(http.MethodDelete, myURL(a.ID)+"/submission/files/"+own, nil, other), http.StatusNotFound)

		var key string
		require.NoError(t, e.tx.QueryRow(context.Background(), "SELECT storage_key FROM submission_files WHERE id = $1", own).Scan(&key))
		res := e.call(http.MethodDelete, myURL(a.ID)+"/submission/files/"+own, nil, f.Student)
		requireStatus(t, res, http.StatusOK)
		assert.Len(t, decodeData[studentAssignment](t, res).Submission.Files, 4)
		assert.NotNil(t, e.queued(key), "the stored file is queued for deletion")
		requireStatus(t, e.call(http.MethodDelete, myURL(a.ID)+"/submission/files/"+own, nil, f.Student), http.StatusNotFound)
	})
	t.Run("removing is refused once handed in", func(t *testing.T) {
		requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)
		own := e.mine(f.Student, a.ID).Submission.Files[0].ID
		requireLocked(t, e.call(http.MethodDelete, myURL(a.ID)+"/submission/files/"+own, nil, f.Student), msgHandedIn)
	})
	t.Run("a student without work can't remove a file", func(t *testing.T) {
		b := e.published(f, nil)
		requireStatus(t, e.call(http.MethodDelete, myURL(b.ID)+"/submission/files/"+missingID, nil, f.Student), http.StatusNotFound)
	})
	t.Run("uploads need storage and obey the limiter", func(t *testing.T) {
		b := e.published(f, nil)
		e.limiter.refuse = true
		requireStatus(t, e.uploadMine(f.Student, b.ID, samplePDF), http.StatusTooManyRequests)
		e.limiter.refuse = false
		e.noFiles = true
		requireStatus(t, e.uploadMine(f.Student, b.ID, samplePDF), http.StatusServiceUnavailable)
		e.noFiles = false
	})
}

// TestFailedStartLeavesNoWork checks a request that fails, or saves nothing,
// doesn't start the student's work: a row would count as started and stop the
// teacher unpublishing or deleting the assignment. The requests go straight to
// the test's transaction, not a savepoint rolled back on an error status.
func TestFailedStartLeavesNoWork(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, nil)
	direct := func(method, path, contentType string, body io.Reader) int {
		req := httptest.NewRequest(method, path, body)
		req.Header.Set("Content-Type", contentType)
		req.Header.Set(testUserHeader, f.Student.ID.String())
		req.Header.Set(testRolesHeader, constants.RoleStudent)
		w := httptest.NewRecorder()
		e.router(e.tx).ServeHTTP(w, req)
		return w.Code
	}
	rows := func() int {
		var n int
		require.NoError(t, e.tx.QueryRow(context.Background(),
			"SELECT COUNT(*) FROM assignment_submissions WHERE assignment_id = $1", a.ID).Scan(&n))
		return n
	}

	contentType, body := multipartFile("file", "notes.txt", []byte("plain text, not a document"))
	assert.Equal(t, http.StatusBadRequest, direct(http.MethodPost, myURL(a.ID)+"/submission/files", contentType, body))
	assert.Equal(t, 0, rows(), "a refused upload")

	e.files.putErr = assert.AnError
	contentType, body = multipartFile("file", "work.pdf", samplePDF)
	assert.Equal(t, http.StatusBadGateway, direct(http.MethodPost, myURL(a.ID)+"/submission/files", contentType, body))
	e.files.putErr = nil
	assert.Equal(t, 0, rows(), "an upload storage refused")

	assert.Equal(t, http.StatusOK, direct(http.MethodPut, myURL(a.ID)+"/submission", "application/json", strings.NewReader(`{"body":"   "}`)))
	assert.Equal(t, 0, rows(), "an empty answer")
	assert.Equal(t, statusNone, e.mine(f.Student, a.ID).Submission.Status)

	requireStatus(t, e.call(http.MethodPost, assignmentURL(a.ID)+"/unpublish", nil, f.Teacher), http.StatusOK)
}
