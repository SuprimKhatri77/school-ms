package users

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
)

const (
	actorID  = "11111111-1111-1111-1111-111111111111"
	targetID = "22222222-2222-2222-2222-222222222222"
)

func TestMain(m *testing.M) {
	gin.SetMode(gin.TestMode)
	validator.Init()
	m.Run()
}

// fakeStore embeds the interface, so a call the test didn't expect panics.
type fakeStore struct {
	Store

	rows      []db.ListUsersRow
	total     int64
	listed    *db.ListUsersParams
	user      db.User
	getErr    error
	setRoles  []string
	setActor  pgtype.UUID
	setResult db.User
	changed   bool
	// rolesEnded are the impersonations SetRoles reports ending.
	rolesEnded []pgtype.UUID
	setErr     error

	setPermissions []string
	permResult     PermissionsResult
	permErr        error
}

func (f *fakeStore) ListUserPermissionEvents(context.Context, pgtype.UUID) ([]db.ListUserPermissionEventsRow, error) {
	return nil, nil
}

func (f *fakeStore) SetPermissions(_ context.Context, actor, _ pgtype.UUID, permissions []string) (PermissionsResult, error) {
	f.setActor = actor
	f.setPermissions = permissions
	return f.permResult, f.permErr
}

func (f *fakeStore) ListUsers(_ context.Context, params db.ListUsersParams) ([]db.ListUsersRow, error) {
	f.listed = &params
	return f.rows, nil
}

func (f *fakeStore) CountUsers(context.Context, db.CountUsersParams) (int64, error) {
	return f.total, nil
}

func (f *fakeStore) GetUserByID(context.Context, pgtype.UUID) (db.User, error) {
	return f.user, f.getErr
}

func (f *fakeStore) ListUserRoleEvents(context.Context, pgtype.UUID) ([]db.ListUserRoleEventsRow, error) {
	return nil, nil
}

func (f *fakeStore) SetRoles(_ context.Context, actor, _ pgtype.UUID, roles []string) (RolesResult, error) {
	f.setActor = actor
	f.setRoles = roles
	return RolesResult{User: f.setResult, Changed: f.changed, EndedImpersonations: f.rolesEnded}, f.setErr
}

type fakeRevoker struct {
	session.TokenRevoker
	revokedUsers    []string
	revokedSessions []string
}

func (r *fakeRevoker) RevokeSession(_ context.Context, sessionID string, _ time.Duration) error {
	r.revokedSessions = append(r.revokedSessions, sessionID)
	return nil
}

func (r *fakeRevoker) RevokeTokensBefore(_ context.Context, userID string, _ time.Time, _ time.Duration) error {
	r.revokedUsers = append(r.revokedUsers, userID)
	return nil
}

func newTestHandler(store Store, revoker *fakeRevoker) *Handler {
	return &Handler{Store: store, Config: &config.Config{AccessTokenTTL: time.Minute}, Revoker: revoker}
}

// serve runs handler as if RequireAuth had let an admin through.
func serve(handler gin.HandlerFunc, method, target, body string) *httptest.ResponseRecorder {
	r := gin.New()
	r.Use(func(c *gin.Context) {
		c.Set(constants.UserIDKey, actorID)
		c.Set(constants.RolesKey, []string{constants.RoleAdmin})
	})
	r.GET("/admin/users", handler)
	r.GET("/admin/users/:id", handler)
	r.PUT("/admin/users/:id/roles", handler)
	r.PUT("/admin/users/:id/permissions", handler)

	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, target, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	r.ServeHTTP(w, req)
	return w
}

func decode(t *testing.T, w *httptest.ResponseRecorder) response.Body {
	t.Helper()
	var body response.Body
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &body))
	return body
}

func testUUID(t *testing.T, s string) pgtype.UUID {
	t.Helper()
	var id pgtype.UUID
	require.NoError(t, id.Scan(s))
	return id
}

func TestList(t *testing.T) {
	t.Run("pages and filters", func(t *testing.T) {
		store := &fakeStore{
			rows:  []db.ListUsersRow{{ID: testUUID(t, targetID), Name: "Ada", Email: "ada@example.com", Roles: []string{constants.RoleTeacher}}},
			total: 45,
		}
		w := serve(newTestHandler(store, &fakeRevoker{}).List, http.MethodGet, "/admin/users?page=2&limit=20&role=teacher&q=%20ada%20", "")

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Equal(t, int32(20), store.listed.Limit.Int32)
		assert.Equal(t, int32(20), store.listed.Offset.Int32)
		assert.Equal(t, "teacher", store.listed.Role.String)
		assert.Equal(t, "ada", store.listed.Q.String, "search is trimmed")

		body := decode(t, w)
		meta := body.Meta.(map[string]any)
		assert.EqualValues(t, 3, meta["total_pages"])
		assert.NotContains(t, w.Body.String(), "password", "no password hash in the list")
	})

	t.Run("defaults without a page", func(t *testing.T) {
		store := &fakeStore{}
		w := serve(newTestHandler(store, &fakeRevoker{}).List, http.MethodGet, "/admin/users", "")
		require.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, int32(20), store.listed.Limit.Int32)
		assert.Equal(t, int32(0), store.listed.Offset.Int32)
		assert.False(t, store.listed.Role.Valid)
		assert.Contains(t, w.Body.String(), `"data":[]`, "an empty page is a list, not null")
	})

	for name, query := range map[string]string{
		"unknown role":   "role=root",
		"limit too high": "limit=500",
		"negative page":  "page=-1",
		"page not a num": "page=abc",
		"page too deep":  "page=1001",
	} {
		t.Run("rejects "+name, func(t *testing.T) {
			w := serve(newTestHandler(&fakeStore{}, &fakeRevoker{}).List, http.MethodGet, "/admin/users?"+query, "")
			assert.Equal(t, http.StatusBadRequest, w.Code)
			assert.Equal(t, constants.InvalidQueryParam, decode(t, w).Code)
		})
	}
}

func TestGet(t *testing.T) {
	t.Run("not found", func(t *testing.T) {
		w := serve(newTestHandler(&fakeStore{getErr: pgx.ErrNoRows}, &fakeRevoker{}).Get, http.MethodGet, "/admin/users/"+targetID, "")
		assert.Equal(t, http.StatusNotFound, w.Code)
	})

	t.Run("malformed id", func(t *testing.T) {
		w := serve(newTestHandler(&fakeStore{}, &fakeRevoker{}).Get, http.MethodGet, "/admin/users/not-a-uuid", "")
		assert.Equal(t, http.StatusBadRequest, w.Code)
		assert.Equal(t, constants.InvalidIDFormat, decode(t, w).Code)
	})

	t.Run("found", func(t *testing.T) {
		store := &fakeStore{user: db.User{ID: testUUID(t, targetID), Name: "Ada", PasswordHash: "secret-hash", Roles: []string{}}}
		w := serve(newTestHandler(store, &fakeRevoker{}).Get, http.MethodGet, "/admin/users/"+targetID, "")
		require.Equal(t, http.StatusOK, w.Code)
		assert.NotContains(t, w.Body.String(), "secret-hash")
		assert.Contains(t, w.Body.String(), `"role_events":[]`)
	})
}

func TestSetRoles(t *testing.T) {
	path := "/admin/users/" + targetID + "/roles"

	t.Run("applies the change and revokes the user's tokens", func(t *testing.T) {
		store := &fakeStore{
			setResult: db.User{ID: testUUID(t, targetID), Roles: []string{constants.RoleStudent, constants.RoleTeacher}},
			changed:   true,
		}
		revoker := &fakeRevoker{}
		w := serve(newTestHandler(store, revoker).SetRoles, http.MethodPut, path, `{"roles":["teacher","student"]}`)

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Equal(t, []string{"teacher", "student"}, store.setRoles)
		assert.Equal(t, testUUID(t, actorID), store.setActor, "the actor comes from the token, not the body")
		assert.Equal(t, []string{targetID}, revoker.revokedUsers)
	})

	t.Run("revokes the impersonations the change ended", func(t *testing.T) {
		ended := testUUID(t, "99999999-9999-4999-8999-999999999999")
		store := &fakeStore{setResult: db.User{ID: testUUID(t, targetID)}, changed: true, rolesEnded: []pgtype.UUID{ended}}
		revoker := &fakeRevoker{}
		w := serve(newTestHandler(store, revoker).SetRoles, http.MethodPut, path, `{"roles":["student"]}`)

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Equal(t, []string{"99999999-9999-4999-8999-999999999999"}, revoker.revokedSessions)
	})

	t.Run("no change keeps the tokens", func(t *testing.T) {
		store := &fakeStore{setResult: db.User{ID: testUUID(t, targetID)}, changed: false}
		revoker := &fakeRevoker{}
		w := serve(newTestHandler(store, revoker).SetRoles, http.MethodPut, path, `{"roles":[]}`)
		require.Equal(t, http.StatusOK, w.Code)
		assert.Empty(t, revoker.revokedUsers)
	})

	errorCases := []struct {
		name string
		err  error
		code int
		want string
	}{
		{"privileged", ErrPrivilegedRole, http.StatusForbidden, constants.RoleChangeForbidden},
		{"demoted actor", ErrNotAdmin, http.StatusForbidden, constants.Forbidden},
		{"last superadmin", ErrLastSuperadmin, http.StatusConflict, constants.LastSuperadmin},
		{"missing user", pgx.ErrNoRows, http.StatusNotFound, constants.UserNotFound},
		{"database down", errors.New("boom"), http.StatusInternalServerError, constants.InternalServerError},
	}
	for _, tc := range errorCases {
		t.Run(tc.name, func(t *testing.T) {
			revoker := &fakeRevoker{}
			w := serve(newTestHandler(&fakeStore{setErr: tc.err}, revoker).SetRoles, http.MethodPut, path, `{"roles":["admin"]}`)
			assert.Equal(t, tc.code, w.Code)
			assert.Equal(t, tc.want, decode(t, w).Code)
			assert.Empty(t, revoker.revokedUsers)
		})
	}

	for name, body := range map[string]string{
		"unknown role":  `{"roles":["root"]}`,
		"missing roles": `{}`,
		"not a list":    `{"roles":"admin"}`,
	} {
		t.Run("rejects "+name, func(t *testing.T) {
			store := &fakeStore{}
			w := serve(newTestHandler(store, &fakeRevoker{}).SetRoles, http.MethodPut, path, body)
			assert.Equal(t, http.StatusBadRequest, w.Code)
			assert.Nil(t, store.setRoles, "the store is never called")
		})
	}
}

func TestSetPermissions(t *testing.T) {
	path := "/admin/users/" + targetID + "/permissions"
	ended := "6a1f0c3e-0000-4000-8000-000000000001"

	t.Run("applies the change and revokes ended impersonations", func(t *testing.T) {
		store := &fakeStore{permResult: PermissionsResult{
			User:                db.User{ID: testUUID(t, targetID), Roles: []string{constants.RoleAdmin}},
			Changed:             true,
			EndedImpersonations: []pgtype.UUID{testUUID(t, ended)},
		}}
		revoker := &fakeRevoker{}
		w := serve(newTestHandler(store, revoker).SetPermissions, http.MethodPut, path, `{"permissions":[]}`)

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Equal(t, []string{}, store.setPermissions)
		assert.Equal(t, testUUID(t, actorID), store.setActor)
		assert.Equal(t, []string{ended}, revoker.revokedSessions)
		assert.Empty(t, revoker.revokedUsers, "the user's own login stays valid")
		assert.Contains(t, w.Body.String(), `"permissions":[]`)
	})

	errorCases := []struct {
		name string
		err  error
		code int
		want string
	}{
		{"not a superadmin", ErrNotSuperadmin, http.StatusForbidden, constants.Forbidden},
		{"target not an admin", ErrPermissionRequiresAdmin, http.StatusBadRequest, constants.PermissionRequiresAdmin},
		{"missing user", pgx.ErrNoRows, http.StatusNotFound, constants.UserNotFound},
		{"database down", errors.New("boom"), http.StatusInternalServerError, constants.InternalServerError},
	}
	for _, tc := range errorCases {
		t.Run(tc.name, func(t *testing.T) {
			revoker := &fakeRevoker{}
			w := serve(newTestHandler(&fakeStore{permErr: tc.err}, revoker).SetPermissions, http.MethodPut, path, `{"permissions":["impersonate"]}`)
			assert.Equal(t, tc.code, w.Code)
			assert.Equal(t, tc.want, decode(t, w).Code)
			assert.Empty(t, revoker.revokedSessions)
		})
	}

	for name, body := range map[string]string{
		"unknown permission":  `{"permissions":["root"]}`,
		"missing permissions": `{}`,
		"too many":            `{"permissions":["impersonate","impersonate"]}`,
	} {
		t.Run("rejects "+name, func(t *testing.T) {
			store := &fakeStore{}
			w := serve(newTestHandler(store, &fakeRevoker{}).SetPermissions, http.MethodPut, path, body)
			assert.Equal(t, http.StatusBadRequest, w.Code)
			assert.Nil(t, store.setPermissions, "the store is never called")
		})
	}
}
