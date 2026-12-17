package auth

import (
	"errors"
	"net/http"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

func TestLogout(t *testing.T) {
	t.Run("revokes the session and its access tokens, and clears cookies", func(t *testing.T) {
		_, token, _ := refreshFixture(t)
		repo := &fakeRepo{}
		revoker := &fakeRevoker{}
		w := serve(newHandler(repo, revoker).Logout, "", refreshCookie(token))

		require.Equal(t, http.StatusOK, w.Code)
		require.Equal(t, []pgtype.UUID{testUUID(2)}, repo.revoked)
		assert.Equal(t, []string{testSessionID}, revoker.sessions, "revoked session tokens")
		assert.Equal(t, testConfig().AccessTokenTTL, revoker.ttl)
		assert.Contains(t, setCookies(w), "access_token", "access cookie should be cleared")
		assert.Empty(t, setCookies(w)["access_token"], "access cookie should be cleared")
	})

	t.Run("falls back to the access token without a refresh token", func(t *testing.T) {
		tokens, err := session.NewTokens(testConfig(), testUser(t), testUUID(2), time.Now())
		require.NoError(t, err)
		access := &http.Cookie{Name: "access_token", Value: tokens.AccessToken}
		for _, cookies := range [][]*http.Cookie{{access}, {access, refreshCookie("not-a-jwt")}} {
			repo := &fakeRepo{}
			revoker := &fakeRevoker{}
			w := serve(newHandler(repo, revoker).Logout, "", cookies...)

			assert.Equal(t, http.StatusOK, w.Code)
			assert.Equal(t, []pgtype.UUID{testUUID(2)}, repo.revoked)
			assert.Equal(t, []string{testSessionID}, revoker.sessions, "revoked session tokens")
		}
	})

	t.Run("ends an impersonation the access cookie carries, and the impersonator's session", func(t *testing.T) {
		_, refresh, _ := refreshFixture(t)
		impID := testUUID(9)
		imp, err := session.SignImpersonation(testConfig(), testUser(t), impID, session.Impersonator{
			UserID: "11111111-1111-4111-8111-111111111111", SessionID: testSessionID, Name: "Admin",
		}, time.Now(), time.Now().Add(session.ImpersonationTTL))
		require.NoError(t, err)
		repo := &fakeRepo{}
		revoker := &fakeRevoker{}
		w := serve(newHandler(repo, revoker).Logout, "", refreshCookie(refresh), &http.Cookie{Name: "access_token", Value: imp})

		require.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, []pgtype.UUID{impID}, repo.endedImpersonations)
		assert.Equal(t, []pgtype.UUID{testUUID(2)}, repo.revoked, "the impersonator's own session ends too")
		assert.Contains(t, revoker.sessions, testSessionID)
	})

	t.Run("with only an impersonation token, the impersonator's session ends", func(t *testing.T) {
		impID := testUUID(9)
		imp, err := session.SignImpersonation(testConfig(), testUser(t), impID, session.Impersonator{
			UserID: "11111111-1111-4111-8111-111111111111", SessionID: testSessionID, Name: "Admin",
		}, time.Now(), time.Now().Add(session.ImpersonationTTL))
		require.NoError(t, err)
		repo := &fakeRepo{}
		revoker := &fakeRevoker{}
		w := serve(newHandler(repo, revoker).Logout, "", &http.Cookie{Name: "access_token", Value: imp})

		require.Equal(t, http.StatusOK, w.Code)
		assert.Equal(t, []pgtype.UUID{impID}, repo.endedImpersonations)
		assert.Equal(t, []pgtype.UUID{testUUID(2)}, repo.revoked, "the impersonator's session, not the impersonation's")
	})

	t.Run("a Redis failure still logs out", func(t *testing.T) {
		_, token, _ := refreshFixture(t)
		repo := &fakeRepo{}
		w := serve(newHandler(repo, &fakeRevoker{err: errors.New("redis down")}).Logout, "", refreshCookie(token))

		assert.Equal(t, http.StatusOK, w.Code)
		assert.Len(t, repo.revoked, 1)
		assert.Contains(t, setCookies(w), "refresh_token", "refresh cookie should be cleared")
		assert.Empty(t, setCookies(w)["refresh_token"], "refresh cookie should be cleared")
	})

	t.Run("works without a session", func(t *testing.T) {
		repo := &fakeRepo{}
		revoker := &fakeRevoker{}
		for _, cookies := range [][]*http.Cookie{nil, {refreshCookie("not-a-jwt")}} {
			assert.Equal(t, http.StatusOK, serve(newHandler(repo, revoker).Logout, "", cookies...).Code)
		}
		assert.Empty(t, repo.revoked)
		assert.Empty(t, revoker.sessions)
	})
}
