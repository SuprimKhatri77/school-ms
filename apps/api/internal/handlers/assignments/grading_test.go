package assignments

import (
	"context"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
)

func workURL(id string, student db.User) string {
	return assignmentURL(id) + "/work/" + utils.UUIDText(student.ID)
}

func (e *testEnv) work(f fixture, id string, student db.User) studentWork {
	e.t.Helper()
	res := e.call(http.MethodGet, workURL(id, student), nil, f.Teacher)
	requireStatus(e.t, res, http.StatusOK)
	return decodeData[studentWork](e.t, res)
}

func (e *testEnv) grade(f fixture, id string, student db.User, body map[string]any) result {
	return e.call(http.MethodPut, workURL(id, student)+"/grade", body, f.Teacher)
}

// handIn has the student write an answer and hand it in through the API.
func (e *testEnv) handIn(student db.User, id, text string) {
	e.t.Helper()
	requireStatus(e.t, e.saveText(student, id, text), http.StatusOK)
	requireStatus(e.t, e.post(student, myURL(id)+"/submission/submit"), http.StatusOK)
}

// classmate enrolls another student in the fixture's section, with a roll
// number when given.
func (e *testEnv) classmate(f fixture, roll string) db.User {
	e.t.Helper()
	ctx := context.Background()
	student := e.user(constants.RoleStudent)
	var section pgtype.UUID
	require.NoError(e.t, e.tx.QueryRow(ctx, "SELECT section_id FROM courses WHERE id = $1", f.CourseID).Scan(&section))
	_, err := e.q.CreateEnrollment(ctx, db.CreateEnrollmentParams{
		StudentID: student.ID, SectionID: section, RollNumber: pgtype.Text{String: roll, Valid: roll != ""},
		EnrolledOn: pgtype.Date{Time: time.Date(5000, 1, 1, 0, 0, 0, 0, time.UTC), Valid: true},
	})
	require.NoError(e.t, err)
	return student
}

func (e *testEnv) leave(student db.User) {
	e.t.Helper()
	_, err := e.tx.Exec(context.Background(),
		"UPDATE enrollments SET status = 'withdrawn', ended_on = enrolled_on WHERE student_id = $1", student.ID)
	require.NoError(e.t, err)
}

func (e *testEnv) workList(f fixture, id string) []studentWorkSummary {
	e.t.Helper()
	res := e.call(http.MethodGet, assignmentURL(id)+"/work", nil, f.Teacher)
	requireStatus(e.t, res, http.StatusOK)
	return decodeData[[]studentWorkSummary](e.t, res)
}

func TestWorkList(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 20, "late_policy": "penalty", "late_penalty_percent": 10})
	e.setTimes(a.ID, "+1 hour", "+2 hours")

	// f.Student has no roll number; the others sort by roll number first.
	second := e.classmate(f, "2")
	first := e.classmate(f, "1")
	gone := e.classmate(f, "3")
	e.handIn(second, a.ID, "answer")
	e.handIn(gone, a.ID, "answer")
	e.leave(gone)
	requireStatus(t, e.saveText(f.Student, a.ID, "just a draft"), http.StatusOK)

	list := e.workList(f, a.ID)
	require.Len(t, list, 4)
	assert.Equal(t, utils.UUIDText(first.ID), list[0].Student.ID, "roll number order")
	assert.Equal(t, utils.UUIDText(second.ID), list[1].Student.ID)
	byID := map[string]studentWorkSummary{}
	for _, item := range list[2:] {
		assert.Nil(t, item.Student.RollNumber, "students without a roll number come last")
		byID[item.Student.ID] = item
	}
	assert.Equal(t, workNotHandedIn, list[0].Status, "never started")
	assert.Equal(t, workHandedIn, list[1].Status)
	assert.True(t, list[1].Student.Enrolled)
	leftItem := byID[utils.UUIDText(gone.ID)]
	assert.False(t, leftItem.Student.Enrolled, "a student who left keeps their work in the list")
	assert.Equal(t, workHandedIn, leftItem.Status)
	draft := byID[utils.UUIDText(f.Student.ID)]
	assert.Equal(t, workNotHandedIn, draft.Status, "a draft isn't handed in")
	assert.Nil(t, draft.SubmittedAt)
	assert.EqualValues(t, 0, draft.FileCount)
	require.NotNil(t, list[1].Student.RollNumber)
	assert.Equal(t, "2", *list[1].Student.RollNumber)

	t.Run("statuses and the late penalty", func(t *testing.T) {
		// Hand-in at 'now' is after a due time moved back: late.
		e.setTimes(a.ID, "-1 hour", "+1 hour")
		requireStatus(t, e.grade(f, a.ID, second, map[string]any{"score": 18}), http.StatusOK)
		got := e.workList(f, a.ID)[1]
		assert.Equal(t, workGraded, got.Status)
		assert.True(t, got.Late)
		require.NotNil(t, got.Score)
		assert.Equal(t, 18.0, *got.Score)
		require.NotNil(t, got.FinalScore)
		assert.Equal(t, 16.2, *got.FinalScore)
		assert.Nil(t, got.ReturnedAt)

		requireStatus(t, e.call(http.MethodPost, workURL(a.ID, second)+"/return", nil, f.Teacher), http.StatusOK)
		got = e.workList(f, a.ID)[1]
		assert.Equal(t, workReturned, got.Status)
		assert.NotNil(t, got.ReturnedAt)
	})
	t.Run("another teacher gets 404", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, assignmentURL(a.ID)+"/work", nil, f.Other), http.StatusNotFound)
	})
}

func TestWorkDetail(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 10})
	e.setTimes(a.ID, "+1 hour", "")

	t.Run("a draft stays private", func(t *testing.T) {
		requireStatus(t, e.saveText(f.Student, a.ID, "secret draft"), http.StatusOK)
		requireStatus(t, e.uploadMine(f.Student, a.ID, samplePDF), http.StatusCreated)
		got := e.work(f, a.ID, f.Student)
		assert.Equal(t, workNotHandedIn, got.Status)
		assert.Equal(t, "", got.Body)
		assert.Empty(t, got.Files)
		assert.False(t, got.CanGrade)
		res := e.call(http.MethodGet, workURL(a.ID, f.Student), nil, f.Teacher)
		assert.NotContains(t, res.Raw, "secret draft")
		assert.Contains(t, res.Raw, `"files":[]`)
	})
	t.Run("handed-in work shows its answer and files", func(t *testing.T) {
		requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)
		got := e.work(f, a.ID, f.Student)
		assert.Equal(t, workHandedIn, got.Status)
		assert.Equal(t, "secret draft", got.Body)
		require.Len(t, got.Files, 1)
		assert.True(t, got.CanGrade)
		assert.Equal(t, "", got.Feedback)
		assert.Nil(t, got.GradedAt)
		assert.Nil(t, got.Score)
	})
	t.Run("a stranger is not found", func(t *testing.T) {
		stranger := e.user(constants.RoleStudent)
		res := e.call(http.MethodGet, workURL(a.ID, stranger), nil, f.Teacher)
		requireStatus(t, res, http.StatusNotFound, constants.NotFound)
		assert.Equal(t, "Student not found", res.Body.Message)
		requireStatus(t, e.call(http.MethodGet, workURL(missingID, f.Student), nil, f.Teacher), http.StatusNotFound)
	})
	t.Run("another teacher can't see it", func(t *testing.T) {
		res := e.call(http.MethodGet, workURL(a.ID, f.Student), nil, f.Other)
		requireStatus(t, res, http.StatusNotFound)
		assert.Equal(t, "Assignment not found", res.Body.Message)
		res = e.call(http.MethodPut, workURL(a.ID, f.Student)+"/grade", map[string]any{"score": 5}, f.Other)
		requireStatus(t, res, http.StatusNotFound)
	})
}

func TestFileLinkForWork(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, nil)
	e.setTimes(a.ID, "+1 hour", "")
	requireStatus(t, e.saveText(f.Student, a.ID, "x"), http.StatusOK)
	mine := decodeData[studentAssignment](t, e.uploadMine(f.Student, a.ID, samplePDF)).Submission
	require.Len(t, mine.Files, 1)
	link := workURL(a.ID, f.Student) + "/files/" + mine.Files[0].ID + "/link"

	requireStatus(t, e.call(http.MethodGet, link, nil, f.Teacher), http.StatusNotFound)

	requireStatus(t, e.post(f.Student, myURL(a.ID)+"/submission/submit"), http.StatusOK)
	res := e.call(http.MethodGet, link, nil, f.Teacher)
	requireStatus(t, res, http.StatusOK)
	assert.Contains(t, res.Raw, "files.example.test")
	requireStatus(t, e.call(http.MethodGet, link, nil, f.Other), http.StatusNotFound)
	missing := workURL(a.ID, f.Student) + "/files/" + missingID + "/link"
	requireStatus(t, e.call(http.MethodGet, missing, nil, f.Teacher), http.StatusNotFound)
}

func TestGradeValidation(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	scored := e.published(f, map[string]any{"points": 20})
	unscored := e.published(f, nil)
	e.setTimes(scored.ID, "+1 hour", "")
	e.setTimes(unscored.ID, "+1 hour", "")
	e.handIn(f.Student, scored.ID, "a")
	e.handIn(f.Student, unscored.ID, "a")

	fieldIs := func(t *testing.T, res result, message string) {
		t.Helper()
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, message, fieldErrorPaths(res)["score"], res.Raw)
	}
	t.Run("a scored assignment needs a score", func(t *testing.T) {
		fieldIs(t, e.grade(f, scored.ID, f.Student, map[string]any{"feedback": "ok"}), "Enter a score")
	})
	t.Run("not above the points", func(t *testing.T) {
		fieldIs(t, e.grade(f, scored.ID, f.Student, map[string]any{"score": 20.5}), "The score can be at most 20")
	})
	t.Run("not negative", func(t *testing.T) {
		requireStatus(t, e.grade(f, scored.ID, f.Student, map[string]any{"score": -1}), http.StatusBadRequest, constants.ValidationFailed)
	})
	t.Run("two decimals at most", func(t *testing.T) {
		fieldIs(t, e.grade(f, scored.ID, f.Student, map[string]any{"score": 7.123}), "Use at most two decimal places")
	})
	t.Run("an unscored assignment takes no score", func(t *testing.T) {
		fieldIs(t, e.grade(f, unscored.ID, f.Student, map[string]any{"score": 1}), "This assignment isn't scored")
	})
	t.Run("feedback has a limit", func(t *testing.T) {
		res := e.grade(f, scored.ID, f.Student, map[string]any{"score": 1, "feedback": strings.Repeat("x", 5001)})
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Contains(t, fieldErrorPaths(res), "feedback")
	})
	t.Run("a valid grade is saved with its feedback", func(t *testing.T) {
		res := e.grade(f, scored.ID, f.Student, map[string]any{"score": 17.25, "feedback": "  Well done  "})
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Grade saved", res.Body.Message)
		got := decodeData[studentWork](t, res)
		assert.Equal(t, workGraded, got.Status)
		require.NotNil(t, got.Score)
		assert.Equal(t, 17.25, *got.Score)
		assert.Equal(t, "Well done", got.Feedback)
		require.NotNil(t, got.GradedByName)
		assert.NotNil(t, got.GradedAt)
		assert.Equal(t, "Test teacher", *got.GradedByName)

		res = e.grade(f, unscored.ID, f.Student, map[string]any{"feedback": "Fine"})
		requireStatus(t, res, http.StatusOK)
		assert.Nil(t, decodeData[studentWork](t, res).Score)
	})
	t.Run("a student of another section is not found", func(t *testing.T) {
		stranger := e.user(constants.RoleStudent)
		res := e.grade(f, scored.ID, stranger, map[string]any{"score": 1})
		requireStatus(t, res, http.StatusNotFound)
		assert.Equal(t, "Student not found", res.Body.Message)
	})
}

func TestGradeMissingWork(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 10})

	t.Run("refused while the time to hand in is not over", func(t *testing.T) {
		e.setTimes(a.ID, "+1 hour", "")
		requireLocked(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 0}),
			"This student hasn't handed in yet. You can grade missing work once the time to hand it in is over.")
		assert.False(t, e.work(f, a.ID, f.Student).CanGrade)
	})
	t.Run("refused while late work is still taken", func(t *testing.T) {
		_, err := e.tx.Exec(context.Background(), "UPDATE assignments SET late_policy = 'accept' WHERE id = $1", a.ID)
		require.NoError(t, err)
		e.setTimes(a.ID, "-1 hour", "+1 hour")
		requireLocked(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 0}),
			"This student hasn't handed in yet. You can grade missing work once the time to hand it in is over.")
	})
	t.Run("allowed once closed, and the student sees it only when returned", func(t *testing.T) {
		e.setTimes(a.ID, "-2 hours", "-1 hour")
		assert.True(t, e.work(f, a.ID, f.Student).CanGrade)
		res := e.grade(f, a.ID, f.Student, map[string]any{"score": 0, "feedback": "Nothing handed in"})
		requireStatus(t, res, http.StatusOK)
		got := decodeData[studentWork](t, res)
		assert.Equal(t, workGraded, got.Status)
		require.NotNil(t, got.Score)
		assert.Equal(t, 0.0, *got.Score)
		assert.Nil(t, got.SubmittedAt)

		// The grade's row has no text or file: the student still sees "not
		// started", so nothing hints at a grade before it's returned.
		mine := e.mine(f.Student, a.ID)
		assert.Equal(t, statusNone, mine.Submission.Status)
		list := decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, f.Student))
		require.Len(t, list, 1)
		assert.Equal(t, statusNone, list[0].Status)
		assert.Nil(t, mine.Submission.Grade)
		assert.Equal(t, windowClosed, mine.Window)
		assert.NotContains(t, e.call(http.MethodGet, myURL(a.ID), nil, f.Student).Raw, "Nothing handed in")

		requireStatus(t, e.call(http.MethodPost, workURL(a.ID, f.Student)+"/return", nil, f.Teacher), http.StatusOK)
		mine = e.mine(f.Student, a.ID)
		assert.Equal(t, statusReturned, mine.Submission.Status)
		require.NotNil(t, mine.Submission.Grade)
		assert.Equal(t, "Nothing handed in", mine.Submission.Grade.Feedback)
		require.NotNil(t, mine.Submission.Grade.Score)
		assert.Equal(t, 0.0, *mine.Submission.Grade.Score)
		assert.False(t, mine.Submission.Late)
	})
}

func TestGradeIsPrivateUntilReturned(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 20})
	e.setTimes(a.ID, "+1 hour", "")
	e.handIn(f.Student, a.ID, "answer")

	requireStatus(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 16, "feedback": "private words"}), http.StatusOK)

	res := e.call(http.MethodGet, myURL(a.ID), nil, f.Student)
	requireStatus(t, res, http.StatusOK)
	got := decodeData[studentAssignment](t, res).Submission
	assert.Equal(t, statusSubmitted, got.Status)
	assert.Nil(t, got.Grade)
	assert.False(t, got.CanEdit)
	assert.NotContains(t, res.Raw, "private words")
	assert.NotContains(t, res.Raw, `"score"`)
	assert.Contains(t, res.Raw, `"grade":null`)

	list := e.call(http.MethodGet, "/student/assignments", nil, f.Student)
	assert.Equal(t, statusSubmitted, decodeData[[]studentSummary](t, list)[0].Status)
	assert.Nil(t, decodeData[[]studentSummary](t, list)[0].FinalScore)
	assert.Empty(t, e.mailer.sent)
}

func TestReturnOne(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 20, "late_policy": "penalty", "late_penalty_percent": 10})
	e.setTimes(a.ID, "+1 hour", "+2 hours")
	e.handIn(f.Student, a.ID, "answer")
	ret := workURL(a.ID, f.Student) + "/return"

	t.Run("work must be graded first", func(t *testing.T) {
		requireLocked(t, e.call(http.MethodPost, ret, nil, f.Teacher), "Grade this work before returning it")
		assert.Empty(t, e.mailer.sent)
	})
	t.Run("a stranger is not found", func(t *testing.T) {
		stranger := e.user(constants.RoleStudent)
		requireStatus(t, e.call(http.MethodPost, workURL(a.ID, stranger)+"/return", nil, f.Teacher), http.StatusNotFound)
	})
	t.Run("returning shows the student their grade and emails them", func(t *testing.T) {
		e.setTimes(a.ID, "-1 hour", "+1 hour") // the work is now late
		requireStatus(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 18, "feedback": "Good but late"}), http.StatusOK)
		res := e.call(http.MethodPost, ret, nil, f.Teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Returned", res.Body.Message)
		got := decodeData[studentWork](t, res)
		assert.Equal(t, workReturned, got.Status)

		mine := e.mine(f.Student, a.ID).Submission
		assert.Equal(t, statusReturned, mine.Status)
		require.NotNil(t, mine.Grade)
		assert.Equal(t, 18.0, *mine.Grade.Score)
		assert.Equal(t, 16.2, *mine.Grade.FinalScore)
		assert.Equal(t, "Good but late", mine.Grade.Feedback)
		list := decodeData[[]studentSummary](t, e.call(http.MethodGet, "/student/assignments", nil, f.Student))
		require.NotNil(t, list[0].FinalScore)
		assert.Equal(t, 16.2, *list[0].FinalScore)

		require.Len(t, e.mailer.sent, 1)
		msg := e.mailer.sent[0]
		assert.Equal(t, f.Student.Email, msg.To)
		assert.Equal(t, "School MS: your work on an assignment is returned", msg.Subject)
		assert.Contains(t, msg.Text, "Score: 16.2 out of 20 (18 before the late penalty).")
		assert.Contains(t, msg.Text, "https://school.example.test/student/assignments/"+a.ID)
		assert.NotContains(t, msg.Text+msg.HTML, "Good but late", "feedback never goes in the email")
	})
	t.Run("returning again changes nothing and sends nothing", func(t *testing.T) {
		res := e.call(http.MethodPost, ret, nil, f.Teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Already returned", res.Body.Message)
		assert.Equal(t, workReturned, decodeData[studentWork](t, res).Status)
		assert.Len(t, e.mailer.sent, 1)
	})
	t.Run("another teacher can't return it", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPost, ret, nil, f.Other), http.StatusNotFound)
	})
}

func TestReturnAll(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 10})
	e.setTimes(a.ID, "+1 hour", "")
	one, two := e.classmate(f, "1"), e.classmate(f, "2")
	for _, s := range []db.User{f.Student, one, two} {
		e.handIn(s, a.ID, "answer")
	}
	returnURL := assignmentURL(a.ID) + "/return"

	t.Run("nothing graded: nothing to return", func(t *testing.T) {
		res := e.call(http.MethodPost, returnURL, map[string]any{}, f.Teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Nothing to return", res.Body.Message)
		assert.Equal(t, 0, decodeData[returnedWork](t, res).Returned)
	})
	requireStatus(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 5}), http.StatusOK)
	requireStatus(t, e.grade(f, a.ID, one, map[string]any{"score": 6}), http.StatusOK)

	t.Run("some students", func(t *testing.T) {
		res := e.call(http.MethodPost, returnURL, map[string]any{"student_ids": []string{utils.UUIDText(f.Student.ID), utils.UUIDText(two.ID)}}, f.Teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Returned 1", res.Body.Message, "two isn't graded")
		assert.Equal(t, 1, decodeData[returnedWork](t, res).Returned)
		require.Len(t, e.mailer.sent, 1)
		assert.Equal(t, f.Student.Email, e.mailer.sent[0].To)
	})
	t.Run("everyone graded and not yet returned", func(t *testing.T) {
		requireStatus(t, e.grade(f, a.ID, two, map[string]any{"score": 7}), http.StatusOK)
		res := e.call(http.MethodPost, returnURL, map[string]any{}, f.Teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, "Returned 2", res.Body.Message)
		assert.Equal(t, 2, decodeData[returnedWork](t, res).Returned)
		require.Len(t, e.mailer.sent, 3)
		assert.ElementsMatch(t, []string{f.Student.Email, one.Email, two.Email},
			[]string{e.mailer.sent[0].To, e.mailer.sent[1].To, e.mailer.sent[2].To})
		assert.Contains(t, e.mailer.sent[2].Text, "out of 10.")
	})
	t.Run("a bad id is refused, and another teacher can't", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodPost, returnURL, map[string]any{"student_ids": []string{"nope"}}, f.Teacher), http.StatusBadRequest)
		requireStatus(t, e.call(http.MethodPost, returnURL, map[string]any{}, f.Other), http.StatusNotFound)
	})
}

func TestRegradeAfterReturn(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 20})
	e.setTimes(a.ID, "+1 hour", "")
	e.handIn(f.Student, a.ID, "answer")
	requireStatus(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 10, "feedback": "first"}), http.StatusOK)
	requireStatus(t, e.call(http.MethodPost, workURL(a.ID, f.Student)+"/return", nil, f.Teacher), http.StatusOK)
	require.Len(t, e.mailer.sent, 1)

	t.Run("a changed score is shown at once and emailed as an update", func(t *testing.T) {
		res := e.grade(f, a.ID, f.Student, map[string]any{"score": 12, "feedback": "second"})
		requireStatus(t, res, http.StatusOK)
		assert.Equal(t, workReturned, decodeData[studentWork](t, res).Status)
		mine := e.mine(f.Student, a.ID).Submission
		require.NotNil(t, mine.Grade)
		assert.Equal(t, 12.0, *mine.Grade.Score)
		assert.Equal(t, "second", mine.Grade.Feedback)
		require.Len(t, e.mailer.sent, 2)
		assert.Equal(t, "School MS: your grade was updated", e.mailer.sent[1].Subject)
		assert.Contains(t, e.mailer.sent[1].Text, "Score: 12 out of 20.")
		assert.NotContains(t, e.mailer.sent[1].Text, "second")
	})
	t.Run("the same score sends no email", func(t *testing.T) {
		requireStatus(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 12, "feedback": "third"}), http.StatusOK)
		assert.Equal(t, "third", e.mine(f.Student, a.ID).Submission.Grade.Feedback)
		assert.Len(t, e.mailer.sent, 2)
	})
	t.Run("a grade not yet returned sends no email", func(t *testing.T) {
		b := e.published(f, map[string]any{"points": 20})
		e.setTimes(b.ID, "+1 hour", "")
		e.handIn(f.Student, b.ID, "answer")
		requireStatus(t, e.grade(f, b.ID, f.Student, map[string]any{"score": 3}), http.StatusOK)
		requireStatus(t, e.grade(f, b.ID, f.Student, map[string]any{"score": 4}), http.StatusOK)
		assert.Len(t, e.mailer.sent, 2)
	})
}

func TestPointsCantGoBelowAGivenScore(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 20})
	e.setTimes(a.ID, "+1 hour", "")
	e.handIn(f.Student, a.ID, "answer")
	requireStatus(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 15}), http.StatusOK)

	res := e.call(http.MethodPut, assignmentURL(a.ID), validBody(map[string]any{"points": 10}), f.Teacher)
	requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
	assert.Contains(t, fieldErrorPaths(res), "points")
	requireStatus(t, e.call(http.MethodPut, assignmentURL(a.ID), validBody(map[string]any{"points": 15}), f.Teacher), http.StatusOK)
}

func TestFinalScoreAndScoreLine(t *testing.T) {
	num := func(s string) pgtype.Numeric {
		var n pgtype.Numeric
		require.NoError(t, n.Scan(s))
		return n
	}
	pen := pgtype.Int4{Int32: 10, Valid: true}
	assert.Equal(t, 16.2, *finalScore(num("18"), true, latePolicyPenalty, pen))
	assert.Equal(t, 18.0, *finalScore(num("18"), false, latePolicyPenalty, pen))
	assert.Equal(t, 18.0, *finalScore(num("18"), true, "accept", pgtype.Int4{}))
	assert.Equal(t, 6.67, *finalScore(num("7.41"), true, latePolicyPenalty, pen), "rounded to two decimals")
	assert.Nil(t, finalScore(pgtype.Numeric{}, true, latePolicyPenalty, pen))
	// Halves round up, as the database's ROUND does: in float64 these land just
	// below the half and used to round down.
	five := pgtype.Int4{Int32: 5, Valid: true}
	assert.Equal(t, 2.19, *finalScore(num("2.3"), true, latePolicyPenalty, five), "2.185")
	assert.Equal(t, 3.9, *finalScore(num("4.1"), true, latePolicyPenalty, five), "3.895")
	assert.Equal(t, 8.08, *finalScore(num("8.5"), true, latePolicyPenalty, five), "8.075")

	twenty := pgtype.Int4{Int32: 20, Valid: true}
	assert.Equal(t, "Score: 16.2 out of 20 (18 before the late penalty).", scoreLine(twenty, num("18"), true, latePolicyPenalty, pen))
	assert.Equal(t, "Score: 18 out of 20.", scoreLine(twenty, num("18"), false, latePolicyPenalty, pen))
	assert.Equal(t, "Your teacher left feedback.", scoreLine(pgtype.Int4{}, pgtype.Numeric{}, false, latePolicyNone, pgtype.Int4{}))
}

// TestDraftWork checks a draft can't be graded or returned: its students can't
// see it, and a grade would leave rows that stop it being deleted.
func TestDraftWork(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.create(f, f.Teacher, map[string]any{"points": 10})
	e.setTimes(a.ID, "-2 hours", "")
	const msg = "Students can't see this assignment yet. Publish it before grading."

	requireLocked(t, e.call(http.MethodGet, assignmentURL(a.ID)+"/work", nil, f.Teacher), msg)
	requireLocked(t, e.call(http.MethodGet, workURL(a.ID, f.Student), nil, f.Teacher), msg)
	requireLocked(t, e.grade(f, a.ID, f.Student, map[string]any{"score": 0}), msg)
	requireLocked(t, e.call(http.MethodPost, workURL(a.ID, f.Student)+"/return", nil, f.Teacher), msg)
	requireLocked(t, e.call(http.MethodPost, assignmentURL(a.ID)+"/return", map[string]any{}, f.Teacher), msg)
	assert.Empty(t, e.mailer.sent)
	requireStatus(t, e.call(http.MethodDelete, assignmentURL(a.ID), nil, f.Teacher), http.StatusOK)
}

// TestReturnSkipsStudentsWhoLeft checks a student who left the class isn't
// emailed: the link would be a dead end for them.
func TestReturnSkipsStudentsWhoLeft(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.published(f, map[string]any{"points": 10})
	e.setTimes(a.ID, "+1 hour", "")
	gone := e.classmate(f, "2")
	for _, s := range []db.User{f.Student, gone} {
		e.handIn(s, a.ID, "answer")
		requireStatus(t, e.grade(f, a.ID, s, map[string]any{"score": 7}), http.StatusOK)
	}
	e.leave(gone)

	res := e.call(http.MethodPost, assignmentURL(a.ID)+"/return", map[string]any{}, f.Teacher)
	requireStatus(t, res, http.StatusOK)
	assert.Equal(t, 2, decodeData[returnedWork](t, res).Returned)
	require.Len(t, e.mailer.sent, 1)
	assert.Equal(t, f.Student.Email, e.mailer.sent[0].To)
}
