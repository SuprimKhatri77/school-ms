package assignments

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/email"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/uploads"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

// These tests run the real handlers and queries against Postgres, inside a
// transaction rolled back when the test ends. They skip without
// TEST_DATABASE_URL; CI sets it in the migrations job.

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	validator.Init()
	os.Exit(m.Run())
}

// testEnv is one test's database transaction, with the fixtures' queries.
type testEnv struct {
	t       *testing.T
	tx      pgx.Tx
	q       *db.Queries
	files   *fakeFiles
	limiter *fakeLimiter
	mailer  *fakeMailer
	// noFiles serves the routes without file storage.
	noFiles bool
}

// fakeFiles keeps stored files in memory. putErr fails each store.
type fakeFiles struct {
	stored map[string][]byte
	putErr error
}

func (f *fakeFiles) PutPrivate(_ context.Context, key string, body io.Reader, _ string) error {
	if f.putErr != nil {
		return f.putErr
	}
	data, err := io.ReadAll(body)
	if err != nil {
		return err
	}
	f.stored[key] = data
	return nil
}

func (f *fakeFiles) DeletePrivate(_ context.Context, key string) error {
	delete(f.stored, key)
	return nil
}

func (f *fakeFiles) PrivateURL(key string, expiresAt time.Time) (string, error) {
	return "https://files.example.test/" + key + "?expires=" + strconv.FormatInt(expiresAt.Unix(), 10), nil
}

// fakeMailer keeps the emails it is asked to send.
type fakeMailer struct{ sent []email.Message }

func (m *fakeMailer) Send(_ context.Context, msg email.Message) error {
	m.sent = append(m.sent, msg)
	return nil
}

// fakeJobs runs background jobs at once.
type fakeJobs struct{}

func (fakeJobs) Go(_ string, job func(ctx context.Context)) { job(context.Background()) }

// fakeLimiter allows everything until refuse is set.
type fakeLimiter struct {
	refuse bool
}

func (l *fakeLimiter) Allow(context.Context, string, int, time.Duration) (bool, time.Duration, error) {
	return !l.refuse, time.Minute, nil
}

func (l *fakeLimiter) Clear(context.Context, string) error { return nil }

func newTestEnv(t *testing.T) *testEnv {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	require.NoError(t, err)
	t.Cleanup(pool.Close)
	tx, err := pool.Begin(ctx)
	require.NoError(t, err)
	t.Cleanup(func() { _ = tx.Rollback(ctx) })

	return &testEnv{
		t: t, tx: tx, q: db.New(tx),
		files: &fakeFiles{stored: map[string][]byte{}}, limiter: &fakeLimiter{}, mailer: &fakeMailer{},
	}
}

const (
	testUserHeader  = "X-Test-User"
	testRolesHeader = "X-Test-Roles"
)

// router serves the package's routes on conn.
func (e *testEnv) router(conn Conn) *gin.Engine {
	var files uploads.FileStore = e.files
	if e.noFiles {
		files = nil
	}
	h := NewHandler(NewStore(conn), files, e.limiter, e.mailer, fakeJobs{}, &config.Config{FrontendURL: "https://school.example.test"})
	r := gin.New()
	// Stands in for RequireAuth: the caller comes from test headers. Role
	// checks on the route group are tested in the routes package.
	r.Use(func(c *gin.Context) {
		if id := c.GetHeader(testUserHeader); id != "" {
			c.Set(constants.UserIDKey, id)
			c.Set(constants.RolesKey, strings.Split(c.GetHeader(testRolesHeader), ","))
		}
	})
	h.TeacherRoutes(r.Group("/teacher"))
	h.StudentRoutes(r.Group("/student"))
	return r
}

// result is a response with its envelope decoded. Data stays raw, for
// decodeData.
type result struct {
	Status  int
	Body    response.Body
	Data    json.RawMessage
	Raw     string
	Headers http.Header
}

// call sends a request with body encoded as JSON (nil for none), as the given
// user when one is passed.
func (e *testEnv) call(method, path string, body any, as ...db.User) result {
	e.t.Helper()
	var reader *bytes.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		require.NoError(e.t, err)
		reader = bytes.NewReader(encoded)
	} else {
		reader = bytes.NewReader(nil)
	}
	return e.send(method, path, "application/json", reader, as...)
}

// send is call with a body of any type.
//
// The request runs in a savepoint, rolled back when the response is an error.
// In production each query runs on its own, but here they share the test's
// transaction, which a failed statement would otherwise abort for the rest of
// the test.
func (e *testEnv) send(method, path, contentType string, body io.Reader, as ...db.User) result {
	e.t.Helper()
	ctx := context.Background()
	savepoint, err := e.tx.Begin(ctx)
	require.NoError(e.t, err)

	req := httptest.NewRequest(method, path, body)
	req.Header.Set("Content-Type", contentType)
	if len(as) > 0 {
		req.Header.Set(testUserHeader, utils.UUIDText(as[0].ID))
		req.Header.Set(testRolesHeader, strings.Join(as[0].Roles, ","))
	}
	w := httptest.NewRecorder()
	e.router(savepoint).ServeHTTP(w, req)
	if w.Code >= http.StatusBadRequest {
		require.NoError(e.t, savepoint.Rollback(ctx))
	} else {
		// Fails if a handler swallowed a failed statement and still answered 2xx.
		require.NoError(e.t, savepoint.Commit(ctx), w.Body.String())
	}

	res := result{Status: w.Code, Raw: w.Body.String(), Headers: w.Header()}
	var envelope struct {
		response.Body
		Data json.RawMessage `json:"data"`
	}
	if w.Body.Len() > 0 {
		require.NoError(e.t, json.Unmarshal(w.Body.Bytes(), &envelope), w.Body.String())
	}
	res.Body = envelope.Body
	res.Data = envelope.Data
	return res
}

// decodeData decodes a response's data into T.
func decodeData[T any](t *testing.T, res result) T {
	t.Helper()
	var out T
	require.NoError(t, json.Unmarshal(res.Data, &out), res.Raw)
	return out
}

// requireStatus fails the test unless res has the status and, when given, the
// error code.
func requireStatus(t *testing.T, res result, status int, code ...string) {
	t.Helper()
	require.Equal(t, status, res.Status, res.Raw)
	if len(code) > 0 {
		require.Equal(t, code[0], res.Body.Code, res.Raw)
	}
}

// fieldErrorPaths maps each field error's path to its message.
func fieldErrorPaths(res result) map[string]string {
	out := map[string]string{}
	for _, fe := range res.Body.Errors {
		out[fe.Field] = fe.Message
	}
	return out
}

// missingID is a well-formed ID no row has.
const missingID = "00000000-0000-4000-8000-000000000000"

func unique(prefix string) string {
	return prefix + "-" + strings.ToUpper(uuid.NewString()[:8])
}

func (e *testEnv) user(roles ...string) db.User {
	e.t.Helper()
	user, err := e.q.CreateUser(context.Background(), db.CreateUserParams{
		Name:         "Test " + strings.Join(roles, " "),
		Email:        uuid.NewString() + "@assignments.test",
		PasswordHash: "not-a-real-hash",
		Roles:        constants.NormalizeRoles(roles),
	})
	require.NoError(e.t, err)
	return user
}

// queued is when the stored file is due for deletion, or nil if it isn't queued.
func (e *testEnv) queued(key string) *time.Time {
	e.t.Helper()
	var due time.Time
	if err := e.tx.QueryRow(context.Background(), "SELECT delete_after FROM stored_file_deletions WHERE storage_key = $1", key).Scan(&due); err != nil {
		return nil
	}
	return &due
}

// fixture is a course with its teachers and a student, in a school whose time
// zone is Asia/Kathmandu (UTC+05:45).
type fixture struct {
	CourseID string
	// Teacher teaches the course; ClassTeacher is its section's class teacher;
	// Other teaches nothing of it.
	Teacher, ClassTeacher, Other db.User
	Student                      db.User
}

// fixtureInstitution saves the fixture's school settings (time zone
// Asia/Kathmandu), as a subtest that changed them puts them back.
func (e *testEnv) fixtureInstitution() {
	e.t.Helper()
	_, err := e.q.UpsertInstitution(context.Background(), db.UpsertInstitutionParams{
		Name: "Test School", Kind: "school", Timezone: "Asia/Kathmandu", Calendar: "ad", Currency: "NPR",
	})
	require.NoError(e.t, err)
}

func (e *testEnv) fixture() fixture {
	e.t.Helper()
	ctx := context.Background()
	e.fixtureInstitution()

	f := fixture{
		Teacher:      e.user(constants.RoleTeacher),
		ClassTeacher: e.user(constants.RoleTeacher),
		Other:        e.user(constants.RoleTeacher),
		Student:      e.user(constants.RoleStudent),
	}
	// Years can't overlap, and a dev database may have some: use a far-future one.
	start := time.Date(5000, 1, 1, 0, 0, 0, 0, time.UTC)
	year, err := e.q.CreateAcademicYear(ctx, db.CreateAcademicYearParams{
		Name:     unique("Year"),
		StartsOn: pgtype.Date{Time: start, Valid: true},
		EndsOn:   pgtype.Date{Time: start.AddDate(1, 0, -1), Valid: true},
	})
	require.NoError(e.t, err)
	program, err := e.q.CreateProgram(ctx, db.CreateProgramParams{Code: unique("P"), Name: unique("Program"), AdvancesBy: "year", IsActive: true})
	require.NoError(e.t, err)
	level, err := e.q.CreateProgramLevel(ctx, db.CreateProgramLevelParams{ProgramID: program.ID, Position: 1, Name: unique("Level")})
	require.NoError(e.t, err)
	subject, err := e.q.CreateSubject(ctx, db.CreateSubjectParams{Code: unique("S"), Name: unique("Subject"), IsActive: true})
	require.NoError(e.t, err)
	section, err := e.q.CreateSection(ctx, db.CreateSectionParams{
		ProgramLevelID: level.ID, AcademicYearID: year.ID, Name: unique("Section"), ClassTeacherID: f.ClassTeacher.ID,
	})
	require.NoError(e.t, err)
	course, err := e.q.CreateCourse(ctx, db.CreateCourseParams{SectionID: section.ID, SubjectID: subject.ID})
	require.NoError(e.t, err)
	require.NoError(e.t, e.q.InsertCourseTeachers(ctx, db.InsertCourseTeachersParams{
		CourseID: course.ID, TeacherIds: []pgtype.UUID{f.Teacher.ID}, IsLeads: []bool{true},
	}))
	_, err = e.q.CreateEnrollment(ctx, db.CreateEnrollmentParams{
		StudentID: f.Student.ID, SectionID: section.ID, EnrolledOn: pgtype.Date{Time: start, Valid: true},
	})
	require.NoError(e.t, err)
	f.CourseID = utils.UUIDText(course.ID)
	return f
}
