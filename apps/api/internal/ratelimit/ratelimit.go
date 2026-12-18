// Package ratelimit limits how often a client can call sensitive endpoints.
package ratelimit

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"log/slog"
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
)

// checkTimeout keeps a slow Redis from delaying auth requests.
const checkTimeout = 500 * time.Millisecond

// Limiter counts hits against a key within a fixed window.
type Limiter interface {
	Allow(ctx context.Context, key string, limit int, window time.Duration) (allowed bool, retryAfter time.Duration, err error)
	Clear(ctx context.Context, key string) error
}

// Rule is a named request budget.
type Rule struct {
	Name   string
	Limit  int
	Window time.Duration
}

var (
	// LoginPerIP slows guessing across many accounts from one address.
	LoginPerIP = Rule{Name: "login:ip", Limit: 20, Window: time.Minute}
	// LoginPerAccount slows guessing one account's password from one address.
	LoginPerAccount = Rule{Name: "login:account", Limit: 10, Window: 15 * time.Minute}
	// LoginPerAccountAnyIP caps guesses at one account from any number of
	// addresses (a botnet gets LoginPerAccount once per IP). Browsers that have
	// logged in to the account before skip it, so spending it doesn't lock the
	// owner out; on a new device, resetting the password clears it.
	LoginPerAccountAnyIP = Rule{Name: "login:account-any-ip", Limit: 50, Window: time.Hour}
	// RegisterPerIP slows bulk account creation.
	RegisterPerIP = Rule{Name: "register:ip", Limit: 10, Window: time.Hour}
	// RegisterPerEmail stops anyone flooding an account holder's inbox by
	// registering with their address, from any number of IPs.
	RegisterPerEmail = Rule{Name: "register:email", Limit: 3, Window: time.Hour}
	// ForgotPasswordPerIP slows probing and bulk sending from one address.
	ForgotPasswordPerIP = Rule{Name: "forgot-password:ip", Limit: 10, Window: time.Hour}
	// ForgotPasswordPerEmail stops anyone flooding one inbox, from any number of IPs.
	ForgotPasswordPerEmail = Rule{Name: "forgot-password:email", Limit: 3, Window: time.Hour}
	// ResetPasswordPerIP slows guessing reset tokens.
	ResetPasswordPerIP = Rule{Name: "reset-password:ip", Limit: 20, Window: 15 * time.Minute}
	// VerifyEmailPerIP slows guessing verification tokens.
	VerifyEmailPerIP = Rule{Name: "verify-email:ip", Limit: 20, Window: 15 * time.Minute}
	// ResendVerificationPerIP slows probing and bulk sending from one address.
	ResendVerificationPerIP = Rule{Name: "resend-verification:ip", Limit: 10, Window: time.Hour}
	// ResendVerificationPerEmail stops anyone flooding one inbox, from any number of IPs.
	ResendVerificationPerEmail = Rule{Name: "resend-verification:email", Limit: 3, Window: time.Hour}
	// UploadPerUser caps how many files one account can upload, which each
	// cost storage and a trip to it. A family uploading every document again a
	// few times stays well under it.
	UploadPerUser = Rule{Name: "upload:user", Limit: 30, Window: time.Hour}
)

// ByIP returns middleware that applies rule to each client IP.
func ByIP(limiter Limiter, rule Rule) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !Check(c, limiter, rule, c.ClientIP()) {
			c.Abort()
			return
		}
		c.Next()
	}
}

// AccountKey identifies one client guessing at one account. The email is hashed
// to keep addresses out of Redis.
func AccountKey(c *gin.Context, email string) string {
	return c.ClientIP() + ":" + HashEmail(email)
}

// HashEmail keeps an address out of Redis while still identifying it.
func HashEmail(email string) string {
	sum := sha256.Sum256([]byte(email))
	return hex.EncodeToString(sum[:])
}

func fullKey(rule Rule, key string) string {
	return "ratelimit:" + rule.Name + ":" + key
}

// Allowed applies rule to key without writing a response, for work that happens
// outside a request. Like Check, it counts in memory if the limiter fails.
func Allowed(ctx context.Context, limiter Limiter, rule Rule, key string) bool {
	ctx, cancel := context.WithTimeout(ctx, checkTimeout)
	defer cancel()

	full := fullKey(rule, key)
	allowed, _, err := limiter.Allow(ctx, full, rule.Limit, rule.Window)
	if err != nil {
		slog.Error("rate limit check failed, counting in memory", "rule", rule.Name, "error", err)
		allowed, _ = fallback.Allow(full, rule.Limit, rule.Window)
	}
	return allowed
}

// ClearAccount resets the login limits for email: this client's, and the one
// across all addresses, so the owner can sign in again after a reset.
func ClearAccount(c *gin.Context, limiter Limiter, email string) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), checkTimeout)
	defer cancel()

	for _, key := range []string{
		fullKey(LoginPerAccount, AccountKey(c, email)),
		fullKey(LoginPerAccountAnyIP, HashEmail(email)),
	} {
		fallback.Clear(key)
		if err := limiter.Clear(ctx, key); err != nil {
			rlog.Error(c, "failed to clear login rate limit", err)
		}
	}
}

// Check applies rule to key. If the budget is spent it writes a 429 and returns
// false. If the limiter fails it logs the error and counts in this process's
// memory instead: a Redis outage neither locks everyone out of logging in nor
// switches the limits off.
func Check(c *gin.Context, limiter Limiter, rule Rule, key string) bool {
	ctx, cancel := context.WithTimeout(c.Request.Context(), checkTimeout)
	defer cancel()

	full := fullKey(rule, key)
	allowed, retryAfter, err := limiter.Allow(ctx, full, rule.Limit, rule.Window)
	if err != nil {
		rlog.Error(c, "rate limit check failed, counting in memory", err, "rule", rule.Name)
		allowed, retryAfter = fallback.Allow(full, rule.Limit, rule.Window)
	}
	if allowed {
		return true
	}

	rlog.Warn(c, "rate limit exceeded", "rule", rule.Name)
	c.Header("Retry-After", strconv.Itoa(int(math.Ceil(retryAfter.Seconds()))))
	response.Error(c, http.StatusTooManyRequests, constants.RateLimited, "Too many attempts, please try again later")
	return false
}
