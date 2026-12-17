package session

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
)

// Cookie names. The web app reads the same names.
const (
	AccessTokenCookie  = "access_token"
	RefreshTokenCookie = "refresh_token"
	// LoggedInCookie is the only one scripts can read. It holds no secret and
	// lets the web app tell whether a session exists.
	LoggedInCookie = "is_logged_in"
	// KnownDeviceCookie marks a browser that has logged in before, so it skips
	// the per-account login cap. It isn't part of the session: logging out
	// keeps it.
	KnownDeviceCookie = "known_device"
)

// SetCookies sets the cookies for a new or rotated session.
func SetCookies(c *gin.Context, cfg *config.Config, accessToken, refreshToken string) {
	setCookie(c, cfg, AccessTokenCookie, accessToken, cfg.AccessCookieMaxAge(), true)
	setCookie(c, cfg, RefreshTokenCookie, refreshToken, cfg.RefreshCookieMaxAge(), true)
	setCookie(c, cfg, LoggedInCookie, "true", cfg.RefreshCookieMaxAge(), false)
}

// SetAccessCookie replaces only the access token, leaving the refresh token as is.
func SetAccessCookie(c *gin.Context, cfg *config.Config, accessToken string) {
	setCookie(c, cfg, AccessTokenCookie, accessToken, cfg.AccessCookieMaxAge(), true)
}

// SetKnownDeviceCookie sets the known-device cookie.
func SetKnownDeviceCookie(c *gin.Context, cfg *config.Config, value string, maxAge int) {
	setCookie(c, cfg, KnownDeviceCookie, value, maxAge, true)
}

// ImpersonationTTL is how long an impersonation lasts. There is no refresh;
// the impersonator starts a new one if they need longer.
const ImpersonationTTL = 15 * time.Minute

// RevocationTTL is how long a revocation marker must be kept: until every
// token it can apply to has expired. That includes impersonation tokens, which
// are checked against the impersonator's markers too.
func RevocationTTL(accessTokenTTL time.Duration) time.Duration {
	return max(accessTokenTTL, ImpersonationTTL)
}

// SetImpersonationCookie puts an impersonation token in place of the access
// token, for as long as the token lasts. The refresh token stays the
// impersonator's own.
func SetImpersonationCookie(c *gin.Context, cfg *config.Config, accessToken string, ttl time.Duration) {
	setCookie(c, cfg, AccessTokenCookie, accessToken, int(ttl.Seconds()), true)
}

// ClearAccessCookie removes only the access token. The next request refreshes
// it from the refresh token, which ends an impersonation in the browser.
func ClearAccessCookie(c *gin.Context, cfg *config.Config) {
	setCookie(c, cfg, AccessTokenCookie, "", -1, true)
}

// ClearCookies removes the session cookies.
func ClearCookies(c *gin.Context, cfg *config.Config) {
	setCookie(c, cfg, AccessTokenCookie, "", -1, true)
	setCookie(c, cfg, RefreshTokenCookie, "", -1, true)
	setCookie(c, cfg, LoggedInCookie, "", -1, false)
}

// setCookie sets a cookie for the whole site. In release mode it's Secure and
// scoped to CookieDomain; locally it's host-only so it works on localhost.
func setCookie(c *gin.Context, cfg *config.Config, name, value string, maxAge int, httpOnly bool) {
	secure := cfg.IsRelease()
	domain := ""
	if secure {
		domain = cfg.CookieDomain
	}
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(name, value, maxAge, "/", domain, secure, httpOnly)
}
