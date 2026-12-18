package assignments

import (
	"bytes"
	"context"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// Files as http.DetectContentType recognises them: only the first bytes count.
var samplePDF = []byte("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n")

func courseURL(courseID string) string { return "/teacher/courses/" + courseID }

func assignmentURL(id string) string { return "/teacher/assignments/" + id }

// validBody is a body that passes every rule; changes override or, set to nil,
// remove its fields.
func validBody(changes map[string]any) map[string]any {
	body := map[string]any{
		"title":       "Essay on rivers",
		"due_on":      "2026-12-20",
		"due_time":    "23:59",
		"late_policy": "none",
	}
	for k, v := range changes {
		if v == nil {
			delete(body, k)
		} else {
			body[k] = v
		}
	}
	return body
}

func (e *testEnv) create(f fixture, user db.User, changes map[string]any) teacherAssignment {
	e.t.Helper()
	res := e.call(http.MethodPost, courseURL(f.CourseID)+"/assignments", validBody(changes), user)
	requireStatus(e.t, res, http.StatusCreated)
	return decodeData[teacherAssignment](e.t, res)
}

// submit inserts a student's work on the assignment, graded with score when
// it is not nil.
func (e *testEnv) submit(f fixture, assignmentID string, score *float64) {
	e.t.Helper()
	_, err := e.tx.Exec(context.Background(),
		`INSERT INTO assignment_submissions (assignment_id, student_id, submitted_at, graded_at, score)
		 VALUES ($1, $2, NOW(), CASE WHEN $3::NUMERIC IS NULL THEN NULL ELSE NOW() END, $3::NUMERIC)`,
		assignmentID, f.Student.ID, score)
	require.NoError(e.t, err)
}

func TestAccess(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	created := e.create(f, f.Teacher, nil)
	fileURL := assignmentURL(created.ID) + "/files"

	type route struct {
		method, path string
		body         any
		status       int
	}
	routes := func(created teacherAssignment) []route {
		return []route{
			{http.MethodGet, courseURL(f.CourseID), nil, http.StatusOK},
			{http.MethodGet, courseURL(f.CourseID) + "/assignments", nil, http.StatusOK},
			{http.MethodPost, courseURL(f.CourseID) + "/assignments", validBody(nil), http.StatusCreated},
			{http.MethodGet, assignmentURL(created.ID), nil, http.StatusOK},
			{http.MethodPut, assignmentURL(created.ID), validBody(map[string]any{"title": "New"}), http.StatusOK},
			{http.MethodPost, assignmentURL(created.ID) + "/publish", nil, http.StatusOK},
			{http.MethodPost, assignmentURL(created.ID) + "/unpublish", nil, http.StatusOK},
			{http.MethodDelete, assignmentURL(created.ID), nil, http.StatusOK},
		}
	}

	t.Run("the course's teacher and the section's class teacher may use every route", func(t *testing.T) {
		for _, user := range []db.User{f.Teacher, f.ClassTeacher} {
			own := e.create(f, user, nil)
			for _, r := range routes(own) {
				res := e.call(r.method, r.path, r.body, user)
				requireStatus(t, res, r.status)
			}
		}
	})

	t.Run("another teacher gets 404 on every route, as for one that doesn't exist", func(t *testing.T) {
		for _, r := range routes(created) {
			res := e.call(r.method, r.path, r.body, f.Other)
			requireStatus(t, res, http.StatusNotFound, constants.NotFound)
			wanted := "Assignment not found"
			if strings.Contains(r.path, "/courses/") {
				wanted = "Course not found"
			}
			assert.Equal(t, wanted, res.Body.Message, "%s %s", r.method, r.path)
		}
		for _, path := range []string{fileURL + "/" + missingID, fileURL + "/" + missingID + "/link"} {
			method := http.MethodDelete
			if strings.HasSuffix(path, "/link") {
				method = http.MethodGet
			}
			requireStatus(t, e.call(method, path, nil, f.Other), http.StatusNotFound)
		}
		ghost := routes(teacherAssignment{ID: missingID})
		ghost[0].path = courseURL(missingID)
		for _, r := range []route{ghost[0], ghost[3], ghost[4], ghost[7]} {
			requireStatus(t, e.call(r.method, r.path, r.body, f.Teacher), http.StatusNotFound, constants.NotFound)
		}
	})

	t.Run("a path ID that isn't a UUID is a 400", func(t *testing.T) {
		requireStatus(t, e.call(http.MethodGet, assignmentURL("nope"), nil, f.Teacher), http.StatusBadRequest)
	})
}

func TestGetCourseAndList(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()

	res := e.call(http.MethodGet, courseURL(f.CourseID), nil, f.Teacher)
	requireStatus(t, res, http.StatusOK)
	course := decodeData[map[string]any](t, res)
	assert.Equal(t, f.CourseID, course["id"])
	assert.EqualValues(t, 1, course["student_count"])
	assert.Nil(t, course["academic_term"])
	assert.Contains(t, course, "academic_term", "null, not left out")
	assert.NotEmpty(t, course["subject"].(map[string]any)["code"])

	early := e.create(f, f.Teacher, map[string]any{"title": "Early", "due_on": "2026-12-01", "points": 10})
	late := e.create(f, f.Teacher, map[string]any{"title": "Late", "due_on": "2026-12-30"})
	e.submit(f, early.ID, nil)

	res = e.call(http.MethodGet, courseURL(f.CourseID)+"/assignments", nil, f.Teacher)
	requireStatus(t, res, http.StatusOK)
	list := decodeData[[]assignmentSummary](t, res)
	require.Len(t, list, 2)
	assert.Equal(t, late.ID, list[0].ID, "latest due first")
	assert.Equal(t, early.ID, list[1].ID)
	assert.Equal(t, int32(1), list[1].SubmittedCount)
	require.NotNil(t, list[1].Points)
	assert.Nil(t, list[0].Points)
	assert.Nil(t, list[0].PublishedAt)
}

func TestCreateAssignment(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()

	t.Run("returns the details as the form took them, due_at in UTC", func(t *testing.T) {
		res := e.call(http.MethodPost, courseURL(f.CourseID)+"/assignments", validBody(map[string]any{
			"instructions": "  Write 500 words.  ", "points": 20, "late_policy": "penalty", "late_penalty_percent": 10,
			"late_until_on": "2026-12-27", "late_until_time": "12:00",
		}), f.Teacher)
		requireStatus(t, res, http.StatusCreated)
		raw := decodeData[map[string]any](t, res)
		for _, field := range []string{"published_at", "max_score"} {
			assert.Contains(t, raw, field)
			assert.Nil(t, raw[field], field)
		}
		assert.Equal(t, "2026-12-20T18:14:00Z", raw["due_at"])
		assert.Equal(t, "2026-12-27T06:15:00Z", raw["late_until"])

		a := decodeData[teacherAssignment](t, res)
		assert.Equal(t, "2026-12-20", a.DueOn)
		assert.Equal(t, "23:59", a.DueTime)
		assert.Equal(t, "Write 500 words.", a.Instructions)
		assert.Equal(t, f.CourseID, a.CourseID)
		require.NotNil(t, a.Points)
		assert.Equal(t, int32(20), *a.Points)
		require.NotNil(t, a.LateUntilOn)
		assert.Equal(t, "2026-12-27", *a.LateUntilOn)
		assert.Equal(t, "12:00", *a.LateUntilTime)
		require.NotNil(t, a.CreatedByName)
		assert.Equal(t, f.Teacher.Name, *a.CreatedByName)
		assert.Nil(t, a.PublishedAt)
		assert.False(t, a.HasSubmissions)
		assert.NotNil(t, a.Files)
		assert.Empty(t, a.Files)
	})

	t.Run("a minimal body leaves the optional fields null", func(t *testing.T) {
		a := e.create(f, f.Teacher, nil)
		assert.Nil(t, a.Points)
		assert.Nil(t, a.LatePenaltyPercent)
		assert.Nil(t, a.LateUntil)
		assert.Nil(t, a.LateUntilOn)
		assert.Nil(t, a.LateUntilTime)
		assert.Equal(t, "", a.Instructions)
		assert.Equal(t, "none", a.LatePolicy)
		raw := decodeData[map[string]any](t, e.call(http.MethodGet, assignmentURL(a.ID), nil, f.Teacher))
		for _, field := range []string{"points", "late_penalty_percent", "late_until", "late_until_on", "late_until_time", "published_at", "max_score"} {
			assert.Contains(t, raw, field)
			assert.Nil(t, raw[field], field)
		}
	})

	t.Run("each cross-field rule gives its path and message", func(t *testing.T) {
		cases := []struct {
			name    string
			changes map[string]any
			want    map[string]string
		}{
			{"penalty without a percent", map[string]any{"late_policy": "penalty", "points": 10},
				map[string]string{"late_penalty_percent": "Enter the penalty for late work"}},
			{"penalty without points", map[string]any{"late_policy": "penalty", "late_penalty_percent": 10},
				map[string]string{"points": "A late penalty needs points to take it from"}},
			{"penalty without either", map[string]any{"late_policy": "penalty"},
				map[string]string{"late_penalty_percent": "Enter the penalty for late work", "points": "A late penalty needs points to take it from"}},
			{"a percent without the penalty policy", map[string]any{"late_policy": "accept", "late_penalty_percent": 10},
				map[string]string{"late_penalty_percent": "Only the penalty policy takes a late penalty"}},
			{"a cutoff when late work isn't taken", map[string]any{"late_until_on": "2026-12-27", "late_until_time": "12:00"},
				map[string]string{"late_until_on": "Late work isn't taken, so it has no cutoff"}},
			{"half a cutoff when late work isn't taken", map[string]any{"late_until_time": "12:00"},
				map[string]string{"late_until_on": "Late work isn't taken, so it has no cutoff"}},
			{"a cutoff date without a time", map[string]any{"late_policy": "accept", "late_until_on": "2026-12-27"},
				map[string]string{"late_until_time": "Enter both the date and the time late work is taken until"}},
			{"a cutoff time without a date", map[string]any{"late_policy": "accept", "late_until_time": "12:00"},
				map[string]string{"late_until_on": "Enter both the date and the time late work is taken until"}},
			{"a cutoff at the due time", map[string]any{"late_policy": "accept", "late_until_on": "2026-12-20", "late_until_time": "23:59"},
				map[string]string{"late_until_on": "Late work must be taken until after the due time"}},
			{"a cutoff before the due time", map[string]any{"late_policy": "accept", "late_until_on": "2026-12-19", "late_until_time": "23:59"},
				map[string]string{"late_until_on": "Late work must be taken until after the due time"}},
			{"a time that isn't a time", map[string]any{"due_time": "24:00"},
				map[string]string{"due_time": "Enter a time like 23:59"}},
			{"a late time that isn't a time", map[string]any{"late_policy": "accept", "late_until_on": "2026-12-27", "late_until_time": "9:00"},
				map[string]string{"late_until_time": "Enter a time like 23:59"}},
		}
		for _, tc := range cases {
			res := e.call(http.MethodPost, courseURL(f.CourseID)+"/assignments", validBody(tc.changes), f.Teacher)
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
			assert.Equal(t, tc.want, fieldErrorPaths(res), tc.name)
		}
	})

	t.Run("the school's time zone is Asia/Kathmandu before its settings are saved", func(t *testing.T) {
		ctx := context.Background()
		_, err := e.tx.Exec(ctx, "DELETE FROM institution")
		require.NoError(t, err)
		t.Cleanup(func() { e.fixtureInstitution() })
		res := e.call(http.MethodPost, courseURL(f.CourseID)+"/assignments", validBody(nil), f.Teacher)
		requireStatus(t, res, http.StatusCreated)
		assert.Equal(t, "2026-12-20T18:14:00Z", decodeData[map[string]any](t, res)["due_at"])
	})

	t.Run("a cutoff that a clock change puts at or before the due time is a field error", func(t *testing.T) {
		ctx := context.Background()
		_, err := e.tx.Exec(ctx, "UPDATE institution SET timezone = 'America/New_York'")
		require.NoError(t, err)
		t.Cleanup(func() { e.fixtureInstitution() })
		// 02:30 on 8 March 2026 doesn't exist in New York (clocks go 02:00 → 03:00),
		// so it is 03:30 EDT, and a 03:00 cutoff comes before it.
		res := e.call(http.MethodPost, courseURL(f.CourseID)+"/assignments", validBody(map[string]any{
			"due_on": "2026-03-08", "due_time": "02:30",
			"late_policy": "accept", "late_until_on": "2026-03-08", "late_until_time": "03:00",
		}), f.Teacher)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, map[string]string{"late_until_on": "Late work must be taken until after the due time"}, fieldErrorPaths(res))
	})

	t.Run("fields the tags check", func(t *testing.T) {
		cases := []struct {
			changes map[string]any
			field   string
		}{
			{map[string]any{"title": nil}, "title"},
			{map[string]any{"title": "   "}, "title"},
			{map[string]any{"title": strings.Repeat("x", 201)}, "title"},
			{map[string]any{"due_on": nil}, "due_on"},
			{map[string]any{"due_on": "2026-13-01"}, "due_on"},
			{map[string]any{"due_time": nil}, "due_time"},
			{map[string]any{"late_policy": nil}, "late_policy"},
			{map[string]any{"late_policy": "sometimes"}, "late_policy"},
			{map[string]any{"instructions": strings.Repeat("x", 10001)}, "instructions"},
			{map[string]any{"points": 0}, "points"},
			{map[string]any{"points": 1001}, "points"},
			{map[string]any{"points": 1.5}, "points"},
			{map[string]any{"late_policy": "accept", "late_penalty_percent": 0}, "late_penalty_percent"},
			{map[string]any{"late_policy": "penalty", "points": 5, "late_penalty_percent": 101}, "late_penalty_percent"},
		}
		for _, tc := range cases {
			res := e.call(http.MethodPost, courseURL(f.CourseID)+"/assignments", validBody(tc.changes), f.Teacher)
			requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
			assert.Contains(t, fieldErrorPaths(res), tc.field, "%v", tc.changes)
		}
	})
}

func TestUpdateAssignment(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.create(f, f.Teacher, map[string]any{"points": 10})

	t.Run("replaces the details, clearing what is left out", func(t *testing.T) {
		res := e.call(http.MethodPut, assignmentURL(a.ID), validBody(map[string]any{
			"title": "Renamed", "due_on": "2026-12-21", "due_time": "08:30", "late_policy": "accept",
		}), f.Teacher)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[teacherAssignment](t, res)
		assert.Equal(t, "Renamed", got.Title)
		assert.Equal(t, "2026-12-21T02:45:00Z", got.DueAt.Format(time.RFC3339))
		assert.Nil(t, got.Points)
		assert.Equal(t, "accept", got.LatePolicy)
	})

	t.Run("points can't go below a score given", func(t *testing.T) {
		scored := e.create(f, f.Teacher, map[string]any{"points": 10})
		score := 7.5
		e.submit(f, scored.ID, &score)

		res := e.call(http.MethodPut, assignmentURL(scored.ID), validBody(map[string]any{"points": 7}), f.Teacher)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, map[string]string{"points": "Scores up to 7.5 have been given; points can't go below that"}, fieldErrorPaths(res))

		res = e.call(http.MethodPut, assignmentURL(scored.ID), validBody(nil), f.Teacher)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Contains(t, fieldErrorPaths(res), "points", "no points while scores are given")

		res = e.call(http.MethodPut, assignmentURL(scored.ID), validBody(map[string]any{"points": 8}), f.Teacher)
		requireStatus(t, res, http.StatusOK)
		got := decodeData[teacherAssignment](t, res)
		require.NotNil(t, got.MaxScore)
		assert.InDelta(t, 7.5, *got.MaxScore, 0.001)
		assert.True(t, got.HasSubmissions)

		// A whole score is formatted without decimals.
		whole := e.create(f, f.Teacher, map[string]any{"points": 10})
		score = 8
		e.submit(f, whole.ID, &score)
		res = e.call(http.MethodPut, assignmentURL(whole.ID), validBody(map[string]any{"points": 5}), f.Teacher)
		assert.Equal(t, "Scores up to 8 have been given; points can't go below that", fieldErrorPaths(res)["points"])
	})

	t.Run("a submission without a score doesn't hold points", func(t *testing.T) {
		unscored := e.create(f, f.Teacher, map[string]any{"points": 10})
		e.submit(f, unscored.ID, nil)
		requireStatus(t, e.call(http.MethodPut, assignmentURL(unscored.ID), validBody(nil), f.Teacher), http.StatusOK)
	})
}

func TestPublishUnpublishDelete(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()

	t.Run("publish keeps the first publish time", func(t *testing.T) {
		a := e.create(f, f.Teacher, nil)
		first := decodeData[teacherAssignment](t, e.call(http.MethodPost, assignmentURL(a.ID)+"/publish", nil, f.Teacher))
		require.NotNil(t, first.PublishedAt)
		again := decodeData[teacherAssignment](t, e.call(http.MethodPost, assignmentURL(a.ID)+"/publish", nil, f.Teacher))
		assert.Equal(t, *first.PublishedAt, *again.PublishedAt)

		back := decodeData[teacherAssignment](t, e.call(http.MethodPost, assignmentURL(a.ID)+"/unpublish", nil, f.Teacher))
		assert.Nil(t, back.PublishedAt)
	})

	t.Run("unpublish and delete are refused once students have started work", func(t *testing.T) {
		a := e.create(f, f.Teacher, nil)
		requireStatus(t, e.call(http.MethodPost, assignmentURL(a.ID)+"/publish", nil, f.Teacher), http.StatusOK)
		e.submit(f, a.ID, nil)

		res := e.call(http.MethodPost, assignmentURL(a.ID)+"/unpublish", nil, f.Teacher)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Equal(t, "Students have started work on this assignment; it can't be unpublished", res.Body.Message)
		res = e.call(http.MethodDelete, assignmentURL(a.ID), nil, f.Teacher)
		requireStatus(t, res, http.StatusConflict, constants.InUse)
		assert.Equal(t, "Students have started work on this assignment; it can't be deleted", res.Body.Message)
		requireStatus(t, e.call(http.MethodGet, assignmentURL(a.ID), nil, f.Teacher), http.StatusOK)
	})

	t.Run("delete removes the assignment and queues its files' storage keys", func(t *testing.T) {
		a := e.create(f, f.Teacher, nil)
		e.uploadFile(f.Teacher, a.ID, "a.pdf", samplePDF)
		e.uploadFile(f.Teacher, a.ID, "b.pdf", samplePDF)
		var keys []string
		rows, err := e.tx.Query(context.Background(), "SELECT storage_key FROM assignment_files WHERE assignment_id = $1", a.ID)
		require.NoError(t, err)
		for rows.Next() {
			var key string
			require.NoError(t, rows.Scan(&key))
			keys = append(keys, key)
		}
		rows.Close()
		require.Len(t, keys, 2)
		for _, key := range keys {
			assert.Nil(t, e.queued(key), "a file in use isn't queued")
		}

		requireStatus(t, e.call(http.MethodDelete, assignmentURL(a.ID), nil, f.Teacher), http.StatusOK)
		requireStatus(t, e.call(http.MethodGet, assignmentURL(a.ID), nil, f.Teacher), http.StatusNotFound)
		for _, key := range keys {
			due := e.queued(key)
			require.NotNil(t, due, key)
			assert.False(t, due.After(time.Now().Add(time.Minute)), "due now")
		}
	})
}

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

func (e *testEnv) upload(user db.User, assignmentID, fileName string, data []byte) result {
	e.t.Helper()
	contentType, body := multipartFile("file", fileName, data)
	return e.send(http.MethodPost, assignmentURL(assignmentID)+"/files", contentType, body, user)
}

func (e *testEnv) uploadFile(user db.User, assignmentID, fileName string, data []byte) teacherAssignment {
	e.t.Helper()
	res := e.upload(user, assignmentID, fileName, data)
	requireStatus(e.t, res, http.StatusCreated)
	return decodeData[teacherAssignment](e.t, res)
}

func TestFiles(t *testing.T) {
	e := newTestEnv(t)
	f := e.fixture()
	a := e.create(f, f.Teacher, nil)

	t.Run("upload saves the row, keeps the file and takes its key off the queue", func(t *testing.T) {
		got := e.uploadFile(f.ClassTeacher, a.ID, "../notes.pdf", samplePDF)
		require.Len(t, got.Files, 1)
		assert.Equal(t, "notes.pdf", got.Files[0].FileName)
		assert.Equal(t, "application/pdf", got.Files[0].ContentType)
		assert.Equal(t, int32(len(samplePDF)), got.Files[0].SizeBytes)

		var key, uploader string
		require.NoError(t, e.tx.QueryRow(context.Background(),
			"SELECT storage_key, uploaded_by::TEXT FROM assignment_files WHERE id = $1", got.Files[0].ID).Scan(&key, &uploader))
		assert.True(t, strings.HasPrefix(key, "assignments/"+a.ID+"/"), key)
		assert.Equal(t, samplePDF, e.files.stored[key])
		assert.Nil(t, e.queued(key))
		assert.Equal(t, f.ClassTeacher.ID.String(), uploader)
	})

	t.Run("a file of another type is a 400 on file", func(t *testing.T) {
		res := e.upload(f.Teacher, a.ID, "x.txt", []byte("just text"))
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "Upload a PDF, JPEG, PNG or WebP file", fieldErrorPaths(res)["file"])
	})

	t.Run("another teacher can't upload", func(t *testing.T) {
		requireStatus(t, e.upload(f.Other, a.ID, "a.pdf", samplePDF), http.StatusNotFound)
	})

	t.Run("storage failing is a 502 and the key is due for deletion", func(t *testing.T) {
		before := len(e.files.stored)
		e.files.putErr = assert.AnError
		defer func() { e.files.putErr = nil }()

		// Straight on the test's transaction, not a savepoint rolled back on an
		// error status, so the queued key stays to be read.
		contentType, body := multipartFile("file", "a.pdf", samplePDF)
		req := httptest.NewRequest(http.MethodPost, assignmentURL(a.ID)+"/files", body)
		req.Header.Set("Content-Type", contentType)
		req.Header.Set(testUserHeader, f.Teacher.ID.String())
		req.Header.Set(testRolesHeader, constants.RoleTeacher)
		w := httptest.NewRecorder()
		e.router(e.tx).ServeHTTP(w, req)
		require.Equal(t, http.StatusBadGateway, w.Code, w.Body.String())
		assert.Contains(t, w.Body.String(), constants.StorageUnavailable)
		assert.Len(t, e.files.stored, before)

		var due int
		require.NoError(t, e.tx.QueryRow(context.Background(),
			"SELECT COUNT(*) FROM stored_file_deletions WHERE storage_key LIKE $1 AND delete_after <= NOW()",
			"assignments/"+a.ID+"/%").Scan(&due))
		assert.Equal(t, 1, due)
	})

	t.Run("without file storage, uploads and links answer 503", func(t *testing.T) {
		e.noFiles = true
		defer func() { e.noFiles = false }()
		requireStatus(t, e.upload(f.Teacher, a.ID, "a.pdf", samplePDF), http.StatusServiceUnavailable, constants.StorageUnavailable)
	})

	t.Run("an upload is rate limited", func(t *testing.T) {
		e.limiter.refuse = true
		defer func() { e.limiter.refuse = false }()
		requireStatus(t, e.upload(f.Teacher, a.ID, "a.pdf", samplePDF), http.StatusTooManyRequests)
	})

	t.Run("link gives a URL that isn't cached; unknown files are 404", func(t *testing.T) {
		got := decodeData[teacherAssignment](t, e.call(http.MethodGet, assignmentURL(a.ID), nil, f.Teacher))
		require.NotEmpty(t, got.Files)
		fileID := got.Files[0].ID

		res := e.call(http.MethodGet, assignmentURL(a.ID)+"/files/"+fileID+"/link", nil, f.ClassTeacher)
		requireStatus(t, res, http.StatusOK)
		link := decodeData[map[string]string](t, res)
		assert.True(t, strings.HasPrefix(link["url"], "https://files.example.test/assignments/"+a.ID+"/"), link["url"])
		assert.NotEmpty(t, link["expires_at"])
		assert.Equal(t, "no-store", res.Headers.Get("Cache-Control"))

		requireStatus(t, e.call(http.MethodGet, assignmentURL(a.ID)+"/files/"+missingID+"/link", nil, f.Teacher), http.StatusNotFound)
		requireStatus(t, e.call(http.MethodGet, assignmentURL(a.ID)+"/files/"+fileID+"/link", nil, f.Other), http.StatusNotFound)
		// A file of another assignment isn't reachable through this one.
		b := e.create(f, f.Teacher, nil)
		requireStatus(t, e.call(http.MethodGet, assignmentURL(b.ID)+"/files/"+fileID+"/link", nil, f.Teacher), http.StatusNotFound)
	})

	t.Run("at most 10 files", func(t *testing.T) {
		full := e.create(f, f.Teacher, nil)
		for i := 0; i < 10; i++ {
			e.uploadFile(f.Teacher, full.ID, "f.pdf", samplePDF)
		}
		before := len(e.files.stored)
		res := e.upload(f.Teacher, full.ID, "f.pdf", samplePDF)
		requireStatus(t, res, http.StatusBadRequest, constants.ValidationFailed)
		assert.Equal(t, "An assignment can have up to 10 files", fieldErrorPaths(res)["file"])
		assert.Len(t, e.files.stored, before, "refused before the file is read")
	})

	t.Run("remove deletes the row, queues the file and answers with the assignment", func(t *testing.T) {
		b := e.create(f, f.Teacher, nil)
		got := e.uploadFile(f.Teacher, b.ID, "a.pdf", samplePDF)
		fileID := got.Files[0].ID
		var key string
		require.NoError(t, e.tx.QueryRow(context.Background(), "SELECT storage_key FROM assignment_files WHERE id = $1", fileID).Scan(&key))

		requireStatus(t, e.call(http.MethodDelete, assignmentURL(b.ID)+"/files/"+fileID, nil, f.Other), http.StatusNotFound)
		res := e.call(http.MethodDelete, assignmentURL(b.ID)+"/files/"+fileID, nil, f.Teacher)
		requireStatus(t, res, http.StatusOK)
		assert.Empty(t, decodeData[teacherAssignment](t, res).Files)
		assert.NotNil(t, e.queued(key))

		res = e.call(http.MethodDelete, assignmentURL(b.ID)+"/files/"+fileID, nil, f.Teacher)
		requireStatus(t, res, http.StatusNotFound, constants.NotFound)
		assert.Equal(t, "File not found", res.Body.Message)
		requireStatus(t, e.call(http.MethodDelete, assignmentURL(b.ID)+"/files/"+missingID, nil, f.Teacher), http.StatusNotFound)
	})
}
