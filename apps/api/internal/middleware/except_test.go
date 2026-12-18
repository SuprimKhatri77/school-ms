package middleware

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestExcept(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(Except([]string{"PUT /upload/:id"}, BodyLimit(4)))
	read := func(c *gin.Context) {
		if _, err := c.GetRawData(); err != nil {
			c.Status(http.StatusRequestEntityTooLarge)
			return
		}
		c.Status(http.StatusOK)
	}
	r.PUT("/upload/:id", BodyLimit(16), read)
	r.PUT("/other/:id", read)
	r.POST("/upload/:id", read)

	send := func(method, path, body string) int {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
		return w.Code
	}
	assert.Equal(t, http.StatusOK, send(http.MethodPut, "/upload/1", "0123456789"), "the listed route has its own limit")
	assert.Equal(t, http.StatusRequestEntityTooLarge, send(http.MethodPut, "/upload/1", strings.Repeat("x", 17)), "which still applies")
	assert.Equal(t, http.StatusRequestEntityTooLarge, send(http.MethodPut, "/other/1", "0123456789"), "other routes keep the global one")
	assert.Equal(t, http.StatusRequestEntityTooLarge, send(http.MethodPost, "/upload/1", "0123456789"), "and other methods on the same path")
}

func TestLongRequest(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/", LongRequest(time.Hour), func(c *gin.Context) {
		deadline, ok := c.Request.Context().Deadline()
		assert.True(t, ok)
		assert.WithinDuration(t, time.Now().Add(time.Hour), deadline, time.Minute)
		c.Status(http.StatusOK)
	})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/", nil))
	assert.Equal(t, http.StatusOK, w.Code)
}

// TestLongRequestOutlastsServerTimeouts sends a body slower than the server's
// ReadTimeout allows: only a route with LongRequest gets it all.
func TestLongRequestOutlastsServerTimeouts(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	read := func(c *gin.Context) {
		if _, err := c.GetRawData(); err != nil {
			c.Status(http.StatusBadRequest)
			return
		}
		c.Status(http.StatusOK)
	}
	r.PUT("/long", LongRequest(5*time.Second), read)
	r.PUT("/short", read)

	srv := httptest.NewUnstartedServer(r)
	srv.Config.ReadTimeout = 200 * time.Millisecond
	srv.Config.WriteTimeout = 200 * time.Millisecond
	srv.Start()
	defer srv.Close()

	slowPut := func(path string) (int, error) {
		pr, pw := io.Pipe()
		go func() {
			for range 5 {
				time.Sleep(100 * time.Millisecond)
				_, _ = pw.Write([]byte("chunk"))
			}
			_ = pw.Close()
		}()
		req, _ := http.NewRequest(http.MethodPut, srv.URL+path, pr)
		res, err := srv.Client().Do(req)
		if err != nil {
			return 0, err
		}
		defer func() { _ = res.Body.Close() }()
		return res.StatusCode, nil
	}

	status, err := slowPut("/long")
	assert.NoError(t, err)
	assert.Equal(t, http.StatusOK, status)

	status, err = slowPut("/short")
	assert.True(t, err != nil || status != http.StatusOK, "the default timeout cut the slow body off")
}
