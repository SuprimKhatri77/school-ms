package auth

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"golang.org/x/crypto/bcrypt"
)

func TestLogin(t *testing.T) {
	t.Run("sets cookies and returns only public fields", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		w := serve(newHandler(repo).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		cookies := setCookies(w)
		for _, name := range []string{"access_token", "refresh_token", "is_logged_in"} {
			assert.NotEmpty(t, cookies[name], "cookie %s not set", name)
		}

		var res struct {
			Data map[string]any `json:"data"`
		}
		require.NoError(t, json.Unmarshal(w.Body.Bytes(), &res))
		assert.Equal(t, "01010101-0101-0101-0101-010101010101", res.Data["id"])
		for _, key := range []string{"created_at", "updated_at", "image_url", "password_hash"} {
			assert.NotContains(t, res.Data, key)
		}
	})

	t.Run("ends an impersonation the access cookie carries, since the cookie is replaced", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		w := serve(newHandler(repo).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`, impersonationCookie(t, testUUID(9)))

		require.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Equal(t, []pgtype.UUID{testUUID(9)}, repo.endedImpersonations)
	})

	t.Run("refuses an unverified email without creating a session", func(t *testing.T) {
		repo := &fakeRepo{user: unverifiedUser(t)}
		w := serve(newHandler(repo).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)

		require.Equal(t, http.StatusForbidden, w.Code, w.Body.String())
		assert.Equal(t, constants.EmailNotVerified, decode(t, w).Code)
		assert.Zero(t, repo.sessionsNew)
		assert.Empty(t, setCookies(w))
	})

	t.Run("an unverified account with the wrong password looks like any wrong password", func(t *testing.T) {
		unverified := serve(newHandler(&fakeRepo{user: unverifiedUser(t)}).Login, `{"email":"ada@example.com","password":"wrong-password"}`)
		verified := serve(newHandler(&fakeRepo{user: testUser(t)}).Login, `{"email":"ada@example.com","password":"wrong-password"}`)
		assert.Equal(t, http.StatusUnauthorized, unverified.Code)
		assert.Equal(t, verified.Body.String(), unverified.Body.String())
	})

	t.Run("looks up the normalized email", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		serve(newHandler(repo).Login, `{"email":"Ada@Example.COM","password":"`+testPassword+`"}`)
		assert.Equal(t, "ada@example.com", repo.lookedUp)
	})

	t.Run("wrong password and unknown email respond the same", func(t *testing.T) {
		wrong := serve(newHandler(&fakeRepo{user: testUser(t)}).Login, `{"email":"ada@example.com","password":"wrong-password"}`)
		unknown := serve(newHandler(&fakeRepo{getUserErr: pgx.ErrNoRows}).Login, `{"email":"no@example.com","password":"wrong-password"}`)

		require.Equal(t, http.StatusUnauthorized, wrong.Code, "wrong password")
		require.Equal(t, http.StatusUnauthorized, unknown.Code, "unknown email")
		assert.Equal(t, wrong.Body.String(), unknown.Body.String())
	})

	t.Run("database error is a 500, not invalid credentials", func(t *testing.T) {
		w := serve(newHandler(&fakeRepo{getUserErr: errDB}).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)
		assert.Equal(t, http.StatusInternalServerError, w.Code)
	})

	t.Run("account limit blocks before checking the password", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		w := serve(newHandler(repo, &fakeLimiter{blocked: true}).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)
		require.Equal(t, http.StatusTooManyRequests, w.Code)
		assert.Empty(t, repo.lookedUp, "user was looked up despite the limit")
		assert.Equal(t, constants.RateLimited, decode(t, w).Code)
	})

	t.Run("account limit treats email case variants as one account", func(t *testing.T) {
		limiter := &fakeLimiter{}
		user := testUser(t)
		serve(newHandler(&fakeRepo{user: user}, limiter).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)
		serve(newHandler(&fakeRepo{user: user}, limiter).Login, `{"email":"ADA@example.com","password":"`+testPassword+`"}`)
		if assert.Len(t, limiter.keys, 4, "two rules per attempt") {
			assert.Equal(t, limiter.keys[0], limiter.keys[2])
			assert.Equal(t, limiter.keys[1], limiter.keys[3])
		}
		for _, key := range limiter.keys {
			assert.NotContains(t, key, "ada@example.com", "key contains the raw email")
		}
	})

	t.Run("the cap across all addresses blocks, whatever the IP", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		limiter := &fakeLimiter{blockRule: "login:account-any-ip"}
		w := serve(newHandler(repo, limiter).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)
		require.Equal(t, http.StatusTooManyRequests, w.Code)
		assert.Empty(t, repo.lookedUp, "user was looked up despite the limit")
		if assert.Len(t, limiter.keys, 2) {
			assert.Equal(t, "ratelimit:login:account-any-ip:"+ratelimit.HashEmail("ada@example.com"), limiter.keys[1],
				"keyed on the account alone")
		}
	})

	t.Run("a browser that logged in before skips the cap across all addresses", func(t *testing.T) {
		// Whoever spends the cap with wrong passwords mustn't lock the owner
		// out of the devices they already use.
		const body = `{"email":"ada@example.com","password":"` + testPassword + `"}`
		first := serve(newHandler(&fakeRepo{user: testUser(t)}).Login, body)
		require.Equal(t, http.StatusOK, first.Code, first.Body.String())
		device := setCookies(first)["known_device"]
		require.NotEmpty(t, device, "no known-device cookie")

		blocked := func(cookie *http.Cookie) int {
			limiter := &fakeLimiter{blockRule: "login:account-any-ip"}
			return serve(newHandler(&fakeRepo{user: testUser(t)}, limiter).Login, body, cookie).Code
		}
		assert.Equal(t, http.StatusOK, blocked(&http.Cookie{Name: "known_device", Value: device}))
		assert.Equal(t, http.StatusOK, blocked(&http.Cookie{Name: "known_device", Value: "other." + device}),
			"one of several accounts on the browser")
		assert.Equal(t, http.StatusTooManyRequests, blocked(&http.Cookie{Name: "known_device", Value: device[:len(device)-1] + "A"}),
			"a forged cookie")

		other := newHandler(&fakeRepo{user: testUser(t)})
		other.Config.JWTRefreshSecret = "another-secret"
		assert.NotEqual(t, device, other.knownDeviceMAC("ada@example.com"), "the MAC doesn't depend on the secret")
		assert.NotEqual(t, device, newHandler(nil).knownDeviceMAC("eve@example.com"), "the MAC doesn't depend on the account")
	})

	t.Run("the known-device cookie keeps the newest accounts", func(t *testing.T) {
		h := newHandler(&fakeRepo{user: testUser(t)})
		var entries []string
		for i := range knownDeviceMaxAccounts + 2 {
			entries = append(entries, h.knownDeviceMAC(fmt.Sprintf("user%d@example.com", i)))
		}
		w := serve(h.Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`,
			&http.Cookie{Name: "known_device", Value: strings.Join(entries, ".")})
		require.Equal(t, http.StatusOK, w.Code)

		got := strings.Split(setCookies(w)["known_device"], ".")
		require.Len(t, got, knownDeviceMaxAccounts)
		assert.Equal(t, h.knownDeviceMAC("ada@example.com"), got[0], "the account just used comes first")
		assert.Equal(t, entries[:knownDeviceMaxAccounts-1], got[1:])
	})

	t.Run("a password stored at a lower cost is re-hashed", func(t *testing.T) {
		user := testUser(t) // hashed at bcrypt.MinCost
		repo := &fakeRepo{user: user}
		w := serve(newHandler(repo).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)
		require.Equal(t, http.StatusOK, w.Code)

		require.NotNil(t, repo.upgradedHash, "not re-hashed")
		assert.Equal(t, user.PasswordHash, repo.upgradedHash.OldHash)
		cost, err := bcrypt.Cost([]byte(repo.upgradedHash.NewHash))
		require.NoError(t, err)
		assert.Equal(t, constants.PasswordHashCost, cost)
		assert.NoError(t, bcrypt.CompareHashAndPassword([]byte(repo.upgradedHash.NewHash), []byte(testPassword)))
	})

	t.Run("a wrong password re-hashes nothing", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		serve(newHandler(repo).Login, `{"email":"ada@example.com","password":"wrong-password"}`)
		assert.Nil(t, repo.upgradedHash)
	})

	t.Run("invalid body is rejected before the limiter and the lookup", func(t *testing.T) {
		tests := []struct {
			name      string
			body      string
			wantField string
		}{
			{"malformed JSON", `{"email":`, ""},
			{"missing email", `{"password":"` + testPassword + `"}`, "email"},
			{"invalid email", `{"email":"not-an-email","password":"` + testPassword + `"}`, "email"},
			{"missing password", `{"email":"ada@example.com"}`, "password"},
			{"password over 72 bytes", `{"email":"ada@example.com","password":"` + strings.Repeat("a", 73) + `"}`, "password"},
		}
		for _, tt := range tests {
			t.Run(tt.name, func(t *testing.T) {
				repo := &fakeRepo{user: testUser(t)}
				limiter := &fakeLimiter{}
				w := serve(newHandler(repo, limiter).Login, tt.body)

				require.Equal(t, http.StatusBadRequest, w.Code, w.Body.String())
				res := decode(t, w)
				assert.Equal(t, constants.ValidationFailed, res.Code)
				if tt.wantField != "" && assert.Len(t, res.Errors, 1) {
					assert.Equal(t, tt.wantField, res.Errors[0].Field)
				}
				assert.Empty(t, limiter.keys, "limiter was hit")
				assert.Empty(t, repo.lookedUp, "user was looked up")
			})
		}
	})

	t.Run("the password is not trimmed", func(t *testing.T) {
		w := serve(newHandler(&fakeRepo{user: testUser(t)}).Login, `{"email":"ada@example.com","password":" `+testPassword+` "}`)
		assert.Equal(t, http.StatusUnauthorized, w.Code)
	})

	t.Run("a failed session insert is a 500 without cookies", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t), newSessErr: errDB}
		w := serve(newHandler(repo).Login, `{"email":"ada@example.com","password":"`+testPassword+`"}`)

		require.Equal(t, http.StatusInternalServerError, w.Code)
		assert.Equal(t, constants.InternalServerError, decode(t, w).Code)
		assert.Empty(t, setCookies(w))
	})

	t.Run("an email with surrounding spaces logs in", func(t *testing.T) {
		repo := &fakeRepo{user: testUser(t)}
		w := serve(newHandler(repo).Login, `{"email":"  ada@example.com ","password":"`+testPassword+`"}`)

		assert.Equal(t, http.StatusOK, w.Code, w.Body.String())
		assert.Equal(t, "ada@example.com", repo.lookedUp)
	})
}
