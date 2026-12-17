package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"slices"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

// A known device is a browser that has logged in to an account before. It
// skips the per-account cap across all IPs (LoginPerAccountAnyIP), so someone
// spending that cap with wrong passwords can't lock the owner out of the
// devices they already use. The per-IP limits still apply to it.
//
// The cookie holds one MAC per account (several people can share a computer),
// newest first. A MAC reveals nothing about the account and can't be made
// without the server's secret.
const (
	knownDeviceMaxAccounts = 5
	knownDeviceLifetime    = 365 * 24 * time.Hour
)

// knownDeviceMAC is the cookie's entry for email.
func (h *Handler) knownDeviceMAC(email string) string {
	mac := hmac.New(sha256.New, []byte(h.Config.JWTRefreshSecret))
	mac.Write([]byte("known-device:v1:" + ratelimit.HashEmail(email)))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func knownDeviceEntries(c *gin.Context) []string {
	value, err := c.Cookie(session.KnownDeviceCookie)
	if err != nil || value == "" {
		return nil
	}
	entries := strings.Split(value, ".")
	return entries[:min(len(entries), knownDeviceMaxAccounts)]
}

// isKnownDevice reports whether this browser has logged in to email's account.
func (h *Handler) isKnownDevice(c *gin.Context, email string) bool {
	want := []byte(h.knownDeviceMAC(email))
	for _, entry := range knownDeviceEntries(c) {
		if hmac.Equal([]byte(entry), want) {
			return true
		}
	}
	return false
}

// rememberDevice marks this browser as one that logged in to email's account.
func (h *Handler) rememberDevice(c *gin.Context, email string) {
	mac := h.knownDeviceMAC(email)
	entries := slices.DeleteFunc(knownDeviceEntries(c), func(entry string) bool { return entry == mac })
	entries = append([]string{mac}, entries...)
	entries = entries[:min(len(entries), knownDeviceMaxAccounts)]
	session.SetKnownDeviceCookie(c, h.Config, strings.Join(entries, "."), int(knownDeviceLifetime.Seconds()))
}
