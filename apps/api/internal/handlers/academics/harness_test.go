package academics

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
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
	t  *testing.T
	tx pgx.Tx
	q  *db.Queries
}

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

	return &testEnv{t: t, tx: tx, q: db.New(tx)}
}

// router serves the package's routes on conn.
func router(conn Conn) *gin.Engine {
	h := NewHandler(NewStore(conn))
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
	h.AdminRoutes(r.Group("/admin"))
	h.TeacherRoutes(r.Group("/teacher"))
	h.StudentRoutes(r.Group("/student"))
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
	ctx := context.Background()
	savepoint, err := e.tx.Begin(ctx)
	require.NoError(e.t, err)

	var reader *bytes.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		require.NoError(e.t, err)
		reader = bytes.NewReader(encoded)
	} else {
		reader = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, path, reader)
	req.Header.Set("Content-Type", "application/json")
	if len(as) > 0 {
		req.Header.Set(testUserHeader, utils.UUIDText(as[0].ID))
		req.Header.Set(testRolesHeader, strings.Join(as[0].Roles, ","))
	}
	w := httptest.NewRecorder()
	router(savepoint).ServeHTTP(w, req)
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
		Email:        uuid.NewString() + "@academics.test",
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

func (e *testEnv) subject() db.Subject {
	e.t.Helper()
	subject, err := e.q.CreateSubject(context.Background(), db.CreateSubjectParams{
		Code:     unique("S"),
		Name:     unique("Subject"),
		IsActive: true,
	})
	require.NoError(e.t, err)
	return subject
}

// section makes a section of level in year, in term for term-based programs
// (pass a zero term for yearly ones).
func (e *testEnv) section(level db.ProgramLevel, year db.AcademicYear, term db.AcademicTerm) db.Section {
	e.t.Helper()
	section, err := e.q.CreateSection(context.Background(), db.CreateSectionParams{
		ProgramLevelID: level.ID,
		AcademicYearID: year.ID,
		AcademicTermID: term.ID,
		Name:           unique("Sec"),
	})
	require.NoError(e.t, err)
	return section
}

// round makes an admission round for level in year (and term, for term-based
// programs; pass a zero term for yearly ones), as a draft.
func (e *testEnv) round(level db.ProgramLevel, year db.AcademicYear, term db.AcademicTerm) pgtype.UUID {
	e.t.Helper()
	id, err := e.q.CreateAdmissionRound(context.Background(), db.CreateAdmissionRoundParams{
		ProgramLevelID: level.ID,
		AcademicYearID: year.ID,
		AcademicTermID: term.ID,
		Title:          unique("Round"),
		OpensOn:        year.StartsOn,
		ClosesOn:       year.EndsOn,
	})
	require.NoError(e.t, err)
	return id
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

func lower(s string) string { return strings.ToLower(s) }

// insertCurriculum puts subjects in a level's curriculum, none elective.
func insertCurriculum(levelID pgtype.UUID, subjectIDs ...pgtype.UUID) db.InsertCurriculumSubjectsParams {
	return db.InsertCurriculumSubjectsParams{
		ProgramLevelID: levelID,
		SubjectIds:     subjectIDs,
		IsElectives:    make([]bool, len(subjectIDs)),
	}
}
