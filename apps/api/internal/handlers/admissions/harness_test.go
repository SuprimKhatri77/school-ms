package admissions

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
	"github.com/suprimkhatri77/school-ms/api/internal/session"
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
	mailer  *fakeMailer
	jobs    *fakeJobs
	files   *fakeFiles
	limiter *fakeLimiter
	revoker *fakeRevoker
	// noFiles serves the routes without file storage.
	noFiles bool
}

// fakeFiles keeps stored files in memory. put runs before each store, for a
// test to change things while the upload is under way; putErr fails it.
type fakeFiles struct {
	stored map[string][]byte
	// formats is the format each key was stored as.
	formats map[string]string
	put     func()
	putErr  error
}

func (f *fakeFiles) PutPrivate(_ context.Context, key string, body io.Reader, format string) error {
	if f.put != nil {
		f.put()
	}
	if f.putErr != nil {
		return f.putErr
	}
	data, err := io.ReadAll(body)
	if err != nil {
		return err
	}
	f.stored[key] = data
	f.formats[key] = format
	return nil
}

func (f *fakeFiles) DeletePrivate(_ context.Context, key string) error {
	delete(f.stored, key)
	return nil
}

func (f *fakeFiles) PrivateURL(key string, expiresAt time.Time) (string, error) {
	return "https://files.example.test/" + key + "?expires=" + strconv.FormatInt(expiresAt.Unix(), 10), nil
}

// fakeLimiter allows everything until refuse is set.
type fakeLimiter struct {
	refuse bool
	keys   []string
}

func (l *fakeLimiter) Allow(_ context.Context, key string, _ int, _ time.Duration) (bool, time.Duration, error) {
	l.keys = append(l.keys, key)
	return !l.refuse, time.Minute, nil
}

func (l *fakeLimiter) Clear(context.Context, string) error { return nil }

// fakeRevoker keeps the users whose tokens were revoked, and the sessions.
type fakeRevoker struct{ users, sessions []string }

func (r *fakeRevoker) RevokeTokensBefore(_ context.Context, userID string, _ time.Time, _ time.Duration) error {
	r.users = append(r.users, userID)
	return nil
}

func (r *fakeRevoker) RevokeSession(_ context.Context, sessionID string, _ time.Duration) error {
	r.sessions = append(r.sessions, sessionID)
	return nil
}

func (r *fakeRevoker) Revocations(context.Context, string, string) (session.Revocations, error) {
	return session.Revocations{}, nil
}

// fakeMailer keeps the emails it is asked to send.
type fakeMailer struct{ sent []email.Message }

func (m *fakeMailer) Send(_ context.Context, msg email.Message) error {
	m.sent = append(m.sent, msg)
	return nil
}

// fakeJobs runs background jobs at once and keeps their names.
type fakeJobs struct{ names []string }

func (j *fakeJobs) Go(name string, job func(ctx context.Context)) {
	j.names = append(j.names, name)
	job(context.Background())
}

const testFrontendURL = "https://app.example.test"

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
		t: t, tx: tx, q: db.New(tx), mailer: &fakeMailer{}, jobs: &fakeJobs{},
		files: &fakeFiles{stored: map[string][]byte{}, formats: map[string]string{}}, limiter: &fakeLimiter{},
		revoker: &fakeRevoker{},
	}
}

// router serves the package's routes on conn.
func (e *testEnv) router(conn Conn) *gin.Engine {
	var files FileStore = e.files
	if e.noFiles {
		files = nil
	}
	h := NewHandler(NewStore(conn), e.mailer, e.jobs, files, e.limiter, e.revoker, &config.Config{FrontendURL: testFrontendURL + "/"})
	r := gin.New()
	// Stands in for RequireAuth: the caller comes from test headers. Role
	// checks on whole route groups are tested in the routes package.
	r.Use(func(c *gin.Context) {
		if id := c.GetHeader(testUserHeader); id != "" {
			c.Set(constants.UserIDKey, id)
			c.Set(constants.RolesKey, strings.Split(c.GetHeader(testRolesHeader), ","))
		}
	})
	h.PublicRoutes(r)
	h.ApplicantRoutes(r)
	h.AdminRoutes(r.Group("/admin"))
	return r
}

const (
	testUserHeader  = "X-Test-User"
	testRolesHeader = "X-Test-Roles"
)

// result is a response with its envelope decoded. Data and Meta stay raw, for
// decodeData.
type result struct {
	Status int
	Body   response.Body
	Data   json.RawMessage
	Raw    string
}

// call sends a request with body encoded as JSON (nil for none), as the given
// user when one is passed.
//
// The request runs in a savepoint, rolled back when the response is an error.
// In production each query runs on its own, but here they share the test's
// transaction, which a failed statement would otherwise abort for the rest of
// the test.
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

	res := result{Status: w.Code, Raw: w.Body.String()}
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

// Fixtures. Each makes rows with unique names, since a dev database may already
// hold some.

func unique(prefix string) string {
	return prefix + "-" + strings.ToUpper(uuid.NewString()[:8])
}

func (e *testEnv) user(roles ...string) db.User {
	e.t.Helper()
	user, err := e.q.CreateUser(context.Background(), db.CreateUserParams{
		Name:         "Test " + strings.Join(roles, " "),
		Email:        uuid.NewString() + "@admissions.test",
		PasswordHash: "not-a-real-hash",
		Roles:        constants.NormalizeRoles(roles),
	})
	require.NoError(e.t, err)
	return user
}

// year makes an academic year. Years can't overlap, and a dev database may have
// some, so tests use far-future dates: base 3000 gives 3000-01-01..3000-12-31.
func (e *testEnv) year(base int) db.AcademicYear {
	e.t.Helper()
	y := time.Date(base, 1, 1, 0, 0, 0, 0, time.UTC)
	year, err := e.q.CreateAcademicYear(context.Background(), db.CreateAcademicYearParams{
		Name:     unique("Year"),
		StartsOn: pgtype.Date{Time: y, Valid: true},
		EndsOn:   pgtype.Date{Time: y.AddDate(1, 0, -1), Valid: true},
	})
	require.NoError(e.t, err)
	return year
}

// term makes a term covering the given half (1 or 2) of the year.
func (e *testEnv) term(year db.AcademicYear, half int) db.AcademicTerm {
	e.t.Helper()
	start := year.StartsOn.Time.AddDate(0, 6*(half-1), 0)
	term, err := e.q.CreateAcademicTerm(context.Background(), db.CreateAcademicTermParams{
		AcademicYearID: year.ID,
		Name:           unique("Term"),
		StartsOn:       pgtype.Date{Time: start, Valid: true},
		EndsOn:         pgtype.Date{Time: start.AddDate(0, 6, -1), Valid: true},
	})
	require.NoError(e.t, err)
	return term
}

// program makes a program with the given number of levels.
func (e *testEnv) program(advancesBy string, levels int) (db.Program, []db.ProgramLevel) {
	e.t.Helper()
	ctx := context.Background()
	program, err := e.q.CreateProgram(ctx, db.CreateProgramParams{
		Code:       unique("P"),
		Name:       unique("Program"),
		AdvancesBy: advancesBy,
		IsActive:   true,
	})
	require.NoError(e.t, err)
	out := make([]db.ProgramLevel, 0, levels)
	for i := 1; i <= levels; i++ {
		level, err := e.q.CreateProgramLevel(ctx, db.CreateProgramLevelParams{
			ProgramID: program.ID,
			Position:  int16(i),
			Name:      unique("Level"),
		})
		require.NoError(e.t, err)
		out = append(out, level)
	}
	return program, out
}

// missingID is a well-formed ID no row has.
const missingID = "00000000-0000-4000-8000-000000000000"

// requireStatus fails the test unless res has the status and, when given, the
// error code.
func requireStatus(t *testing.T, res result, status int, code ...string) {
	t.Helper()
	require.Equal(t, status, res.Status, res.Raw)
	if len(code) > 0 {
		require.Equal(t, code[0], res.Body.Code, res.Raw)
	}
}

// today is the institution's today, which round states are measured against.
func (e *testEnv) today() time.Time {
	e.t.Helper()
	today, err := e.q.InstitutionToday(context.Background())
	require.NoError(e.t, err)
	return today.Time
}

// day formats the day offset days from today.
func (e *testEnv) day(offset int) string {
	return e.today().AddDate(0, 0, offset).Format("2006-01-02")
}

// apply inserts an application of applicant to the round in the given status;
// the applicant API arrives in a later change.
func (e *testEnv) apply(roundID string, status string) {
	e.t.Helper()
	applicant := e.user(constants.RoleApplicant)
	submitted := "NOW()"
	decided := "NULL"
	if status == "draft" {
		submitted = "NULL"
	}
	if status == "accepted" || status == "rejected" {
		decided = "NOW()"
	}
	_, err := e.tx.Exec(context.Background(),
		"INSERT INTO applications (round_id, applicant_id, status, submitted_at, decided_at) VALUES ($1, $2, $3, "+submitted+", "+decided+")",
		roundID, applicant.ID, status)
	require.NoError(e.t, err)
}

// decodeInto decodes a response's data into out.
func decodeInto(t *testing.T, res result, out any) {
	t.Helper()
	require.NoError(t, json.Unmarshal(res.Data, out), res.Raw)
}

func indexOf(items []string, want string) int {
	for i, item := range items {
		if item == want {
			return i
		}
	}
	return -1
}

func keys(m map[string]any) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}
