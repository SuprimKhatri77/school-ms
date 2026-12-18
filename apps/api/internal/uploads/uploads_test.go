package uploads

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUploadGate(t *testing.T) {
	g := NewGate()
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	for range maxPerUser {
		require.True(t, g.Enter(c, "a"))
	}
	w := httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	assert.False(t, g.Enter(c, "a"), "one account's uploads are capped")
	assert.Equal(t, http.StatusTooManyRequests, w.Code)
	g.Leave("a")
	c, _ = gin.CreateTestContext(httptest.NewRecorder())
	assert.True(t, g.Enter(c, "a"), "a finished upload frees its place")

	for i := maxPerUser; i < maxInFlight; i++ {
		c, _ = gin.CreateTestContext(httptest.NewRecorder())
		require.True(t, g.Enter(c, fmt.Sprintf("user-%d", i)))
	}
	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	assert.False(t, g.Enter(c, "someone else"), "and so are all of the process's")
	assert.Equal(t, http.StatusServiceUnavailable, w.Code)
}

func TestCleanFileName(t *testing.T) {
	long := strings.Repeat("a", 300) + ".pdf"
	for _, tc := range []struct{ name, contentType, want string }{
		{"Birth certificate.pdf", "application/pdf", "Birth certificate.pdf"},
		{`C:\Users\sam\Desktop\scan.PDF`, "application/pdf", "scan.PDF"},
		{"../../etc/passwd", "application/pdf", "passwd.pdf"},
		{"photo.pdf", "image/png", "photo.png"},
		{"photo.jpeg", "image/jpeg", "photo.jpeg"},
		{"report.exe", "application/pdf", "report.exe.pdf"},
		{"invoice\u202Efdp.exe", "application/pdf", "invoicefdp.exe.pdf"},
		{"tab\tand\nnewline.pdf", "application/pdf", "tab and newline.pdf"},
		{"", "image/webp", "document.webp"},
		{"   .pdf", "application/pdf", "document.pdf"},
		{"bad\xffutf8.png", "image/png", "badutf8.png"},
		{long, "application/pdf", strings.Repeat("a", 196) + ".pdf"},
	} {
		assert.Equal(t, tc.want, CleanFileName(tc.name, tc.contentType), "%q", tc.name)
	}
}
