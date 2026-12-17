package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
)

func TestAllowedOrigins(t *testing.T) {
	got := allowedOrigins(&config.Config{GinMode: "release", FrontendURL: "https://app.example.com"})
	assert.Equal(t, []string{"https://app.example.com"}, got, "configured origin")
	got = allowedOrigins(&config.Config{})
	assert.Equal(t, []string{"http://localhost:3000"}, got, "default origin")
}

// Same-site pages (a sibling subdomain) can send cookies with a POST despite
// SameSite=Lax, so refusing foreign origins is part of the CSRF defence. This
// pins that down: a CORS change that only "adds headers" would remove it.
func TestCORSRefusesForeignOrigins(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(CORS(&config.Config{FrontendURL: "https://app.example.com"}))
	reached := false
	r.POST("/", func(c *gin.Context) {
		reached = true
		c.Status(http.StatusOK)
	})

	send := func(origin string) *httptest.ResponseRecorder {
		reached = false
		req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader("{}"))
		req.Header.Set("Content-Type", "application/json")
		if origin != "" {
			req.Header.Set("Origin", origin)
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w
	}

	for _, origin := range []string{"https://evil.example.com", "https://app.example.com.evil.net", "null"} {
		w := send(origin)
		assert.Equal(t, http.StatusForbidden, w.Code, origin)
		assert.False(t, reached, "%s reached the handler", origin)
	}

	w := send("https://app.example.com")
	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "https://app.example.com", w.Header().Get("Access-Control-Allow-Origin"))

	// Server-to-server calls (the web app's server) send no Origin.
	assert.Equal(t, http.StatusOK, send("").Code)
}
