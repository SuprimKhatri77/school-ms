package impersonation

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
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	validator.Init()
	os.Exit(m.Run())
}

const testSecret = "test-access-secret"

type recordingRevoker struct {
	session.TokenRevoker
	sessions []string
}

func (r *recordingRevoker) RevokeSession(_ context.Context, id string, _ time.Duration) error {
	r.sessions = append(r.sessions, id)
	return nil
}

type testEnv struct {
	t       *testing.T
	tx      pgx.Tx
	q       *db.Queries
	revoker *recordingRevoker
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
	return &testEnv{t: t, tx: tx, q: db.New(tx), revoker: &recordingRevoker{}}
}

// caller is who sends a request: their user, login session and, for an
// impersonation token, the impersonator (RequireAuth's job, stood in for here).
type caller struct {
	user         db.User
	sessionID    string
	impersonator string
}

func (e *testEnv) user(roles []string, permissions ...string) db.User {
	e.t.Helper()
	ctx := context.Background()
	user, err := e.q.CreateUser(ctx, db.CreateUserParams{
		Name:         "Test " + strings.Join(roles, " "),
		Email:        uuid.NewString() + "@impersonation.test",
		PasswordHash: "not-a-real-hash",
		Roles:        constants.NormalizeRoles(roles),
	})
	require.NoError(e.t, err)
	if len(permissions) > 0 {
		user, err = e.q.SetUserPermissions(ctx, db.SetUserPermissionsParams{ID: user.ID, Permissions: permissions})
		require.NoError(e.t, err)
	}
	return user
}

type result struct {
	status  int
	body    response.Body
	data    json.RawMessage
	cookies []*http.Cookie
	raw     string
}

func (e *testEnv) call(method, path string, body any, as caller) result {
	e.t.Helper()
	ctx := context.Background()
	savepoint, err := e.tx.Begin(ctx)
	require.NoError(e.t, err)

	h := &Handler{
		Store:   NewStore(savepoint),
		Config:  &config.Config{JWTAccessSecret: testSecret, AccessTokenTTL: 15 * time.Minute},
		Revoker: e.revoker,
	}
	r := gin.New()
	r.Use(func(c *gin.Context) {
		c.Set(constants.UserIDKey, utils.UUIDText(as.user.ID))
		c.Set(constants.RolesKey, as.user.Roles)
		c.Set(constants.SessionIDKey, as.sessionID)
		if as.impersonator != "" {
			c.Set(constants.ImpersonatorIDKey, as.impersonator)
		}
	})
	r.POST("/admin/impersonations", h.Start)
	r.GET("/admin/impersonations", h.List)
	r.POST("/impersonation/stop", h.Stop)

	var encoded []byte
	if body != nil {
		encoded, err = json.Marshal(body)
		require.NoError(e.t, err)
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(encoded))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "test-agent")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code >= http.StatusBadRequest {
		require.NoError(e.t, savepoint.Rollback(ctx))
	} else {
		require.NoError(e.t, savepoint.Commit(ctx), w.Body.String())
	}

	res := result{status: w.Code, cookies: w.Result().Cookies(), raw: w.Body.String()}
	var envelope struct {
		response.Body
		Data json.RawMessage `json:"data"`
	}
	require.NoError(e.t, json.Unmarshal(w.Body.Bytes(), &envelope), w.Body.String())
	res.body, res.data = envelope.Body, envelope.Data
	return res
}

func accessCookie(t *testing.T, res result) *http.Cookie {
	t.Helper()
	for _, c := range res.cookies {
		if c.Name == session.AccessTokenCookie {
			return c
		}
	}
	t.Fatalf("no access cookie in %s", res.raw)
	return nil
}

func start(e *testEnv, as caller, target db.User) result {
	return e.call(http.MethodPost, "/admin/impersonations", map[string]any{
		"user_id": utils.UUIDText(target.ID), "reason": "Reproducing a bug they reported",
	}, as)
}

func TestStart(t *testing.T) {
	e := newTestEnv(t)
	super := caller{user: e.user([]string{constants.RoleAdmin, constants.RoleSuperAdmin}), sessionID: uuid.NewString()}
	student := e.user([]string{constants.RoleStudent})

	t.Run("a superadmin gets a read-only token for the user, and the start is recorded", func(t *testing.T) {
		res := start(e, super, student)
		require.Equal(t, http.StatusCreated, res.status, res.raw)

		var got sessionResponse
		require.NoError(t, json.Unmarshal(res.data, &got))
		assert.Equal(t, utils.UUIDText(student.ID), got.Target.ID)
		assert.Equal(t, utils.UUIDText(super.user.ID), got.Actor.ID)
		assert.Equal(t, "active", got.Status)
		assert.WithinDuration(t, got.StartedAt.Add(session.ImpersonationTTL), got.ExpiresAt, time.Second)
		require.NotNil(t, got.UserAgent)
		assert.Equal(t, "test-agent", *got.UserAgent)

		cookie := accessCookie(t, res)
		assert.True(t, cookie.HttpOnly)
		assert.InDelta(t, session.ImpersonationTTL.Seconds(), cookie.MaxAge, 5)
		claims, err := session.ParseAccess(cookie.Value, testSecret)
		require.NoError(t, err)
		assert.Equal(t, utils.UUIDText(student.ID), claims.UserID)
		assert.Equal(t, []string{constants.RoleStudent}, claims.Roles)
		assert.Equal(t, got.ID, claims.SessionID)
		require.NotNil(t, claims.Act)
		assert.Equal(t, utils.UUIDText(super.user.ID), claims.Act.UserID)
		assert.Equal(t, super.sessionID, claims.Act.SessionID)
		assert.WithinDuration(t, got.ExpiresAt, claims.ExpiresAt.Time, time.Second)
		for _, c := range res.cookies {
			assert.NotEqual(t, session.RefreshTokenCookie, c.Name, "the impersonator's refresh token is left alone")
		}
	})

	t.Run("starting another ends and revokes the first", func(t *testing.T) {
		other := e.user([]string{constants.RoleTeacher})
		first := start(e, super, student)
		require.Equal(t, http.StatusCreated, first.status)
		var firstSession sessionResponse
		require.NoError(t, json.Unmarshal(first.data, &firstSession))
		e.revoker.sessions = nil

		require.Equal(t, http.StatusCreated, start(e, super, other).status)
		assert.Contains(t, e.revoker.sessions, firstSession.ID)

		rows, err := e.q.ListImpersonationSessions(context.Background(), db.ListImpersonationSessionsParams{ActorID: super.user.ID, Lim: 10})
		require.NoError(t, err)
		active := 0
		for _, r := range rows {
			if !r.EndedAt.Valid {
				active++
			}
			if r.ID == utils.ToNullableUUID(firstSession.ID) {
				assert.Equal(t, "replaced", r.EndReason.String)
			}
		}
		assert.Equal(t, 1, active, "one impersonation at a time")
	})

	t.Run("who may impersonate whom", func(t *testing.T) {
		admin := e.user([]string{constants.RoleAdmin})
		permitted := caller{user: e.user([]string{constants.RoleAdmin}, constants.PermissionImpersonate), sessionID: uuid.NewString()}
		otherSuper := e.user([]string{constants.RoleAdmin, constants.RoleSuperAdmin})
		teacher := e.user([]string{constants.RoleTeacher})

		cases := []struct {
			name   string
			as     caller
			target db.User
			status int
			code   string
		}{
			{"an admin granted the permission views a teacher", permitted, teacher, http.StatusCreated, ""},
			{"an admin without it is refused", caller{user: admin, sessionID: "s"}, teacher, http.StatusForbidden, constants.Forbidden},
			{"a permitted admin can't view an admin", permitted, admin, http.StatusForbidden, constants.ImpersonationNotAllowed},
			{"a superadmin views an admin", super, admin, http.StatusCreated, ""},
			{"nobody views a superadmin", super, otherSuper, http.StatusForbidden, constants.ImpersonationNotAllowed},
			{"nor themselves", super, super.user, http.StatusBadRequest, constants.ImpersonationNotAllowed},
		}
		for _, tc := range cases {
			t.Run(tc.name, func(t *testing.T) {
				res := start(e, tc.as, tc.target)
				require.Equal(t, tc.status, res.status, res.raw)
				if tc.code != "" {
					assert.Equal(t, tc.code, res.body.Code)
					for _, c := range res.cookies {
						assert.NotEqual(t, session.AccessTokenCookie, c.Name, "a refusal sets no token")
					}
				}
			})
		}
	})

	t.Run("a missing user is a 404 and a bad body a 400", func(t *testing.T) {
		res := e.call(http.MethodPost, "/admin/impersonations", map[string]any{"user_id": uuid.NewString(), "reason": "Checking"}, super)
		assert.Equal(t, http.StatusNotFound, res.status)
		res = e.call(http.MethodPost, "/admin/impersonations", map[string]any{"user_id": utils.UUIDText(student.ID)}, super)
		assert.Equal(t, http.StatusBadRequest, res.status, "the reason is required")
	})
}

func TestStop(t *testing.T) {
	e := newTestEnv(t)
	super := caller{user: e.user([]string{constants.RoleAdmin, constants.RoleSuperAdmin}), sessionID: uuid.NewString()}
	student := e.user([]string{constants.RoleStudent})

	t.Run("without an impersonation it's a 400", func(t *testing.T) {
		res := e.call(http.MethodPost, "/impersonation/stop", nil, super)
		assert.Equal(t, http.StatusBadRequest, res.status)
		assert.Equal(t, constants.NotImpersonating, res.body.Code)
	})

	t.Run("ends the session, revokes its token and removes the cookie", func(t *testing.T) {
		started := start(e, super, student)
		require.Equal(t, http.StatusCreated, started.status)
		var s sessionResponse
		require.NoError(t, json.Unmarshal(started.data, &s))
		e.revoker.sessions = nil

		viewing := caller{user: student, sessionID: s.ID, impersonator: utils.UUIDText(super.user.ID)}
		res := e.call(http.MethodPost, "/impersonation/stop", nil, viewing)
		require.Equal(t, http.StatusOK, res.status, res.raw)
		assert.Equal(t, []string{s.ID}, e.revoker.sessions)
		assert.Equal(t, -1, accessCookie(t, res).MaxAge)

		rows, err := e.q.ListImpersonationSessions(context.Background(), db.ListImpersonationSessionsParams{TargetID: student.ID, Lim: 1})
		require.NoError(t, err)
		require.Len(t, rows, 1)
		assert.Equal(t, "stopped", rows[0].EndReason.String)

		again := e.call(http.MethodPost, "/impersonation/stop", nil, viewing)
		assert.Equal(t, http.StatusOK, again.status, "stopping twice is harmless")
	})
}

func TestList(t *testing.T) {
	e := newTestEnv(t)
	super := caller{user: e.user([]string{constants.RoleAdmin, constants.RoleSuperAdmin}), sessionID: uuid.NewString()}
	permitted := caller{user: e.user([]string{constants.RoleAdmin}, constants.PermissionImpersonate), sessionID: uuid.NewString()}
	plainAdmin := caller{user: e.user([]string{constants.RoleAdmin}), sessionID: uuid.NewString()}
	student := e.user([]string{constants.RoleStudent})

	require.Equal(t, http.StatusCreated, start(e, super, student).status)
	require.Equal(t, http.StatusCreated, start(e, permitted, student).status)
	path := "/admin/impersonations?target_id=" + utils.UUIDText(student.ID)

	list := func(as caller, path string) []sessionResponse {
		t.Helper()
		res := e.call(http.MethodGet, path, nil, as)
		require.Equal(t, http.StatusOK, res.status, res.raw)
		var items []sessionResponse
		require.NoError(t, json.Unmarshal(res.data, &items))
		return items
	}

	t.Run("a superadmin sees everyone's", func(t *testing.T) {
		assert.Len(t, list(super, path), 2)
	})

	t.Run("a permitted admin sees only their own, whatever the filter", func(t *testing.T) {
		items := list(permitted, path+"&actor_id="+utils.UUIDText(super.user.ID))
		require.Len(t, items, 1)
		assert.Equal(t, utils.UUIDText(permitted.user.ID), items[0].Actor.ID)
	})

	t.Run("an admin without the permission is refused", func(t *testing.T) {
		res := e.call(http.MethodGet, path, nil, plainAdmin)
		assert.Equal(t, http.StatusForbidden, res.status)
	})
}
