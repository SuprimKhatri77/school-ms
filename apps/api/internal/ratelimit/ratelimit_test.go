package ratelimit

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type fakeLimiter struct {
	allowed    bool
	retryAfter time.Duration
	err        error
	key        string
}

func (l *fakeLimiter) Allow(_ context.Context, key string, _ int, _ time.Duration) (bool, time.Duration, error) {
	l.key = key
	return l.allowed, l.retryAfter, l.err
}

func (l *fakeLimiter) Clear(context.Context, string) error { return nil }

func serve(limiter Limiter) (*httptest.ResponseRecorder, *bool) {
	gin.SetMode(gin.TestMode)
	called := false
	r := gin.New()
	r.POST("/", ByIP(limiter, LoginPerIP), func(c *gin.Context) {
		called = true
		c.Status(http.StatusOK)
	})
	req := httptest.NewRequest(http.MethodPost, "/", nil)
	req.RemoteAddr = "203.0.113.7:1234"
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w, &called
}

func TestByIP(t *testing.T) {
	t.Run("allows within budget", func(t *testing.T) {
		limiter := &fakeLimiter{allowed: true}
		w, called := serve(limiter)
		assert.Equal(t, http.StatusOK, w.Code)
		assert.True(t, *called, "handler not called")
		assert.Equal(t, "ratelimit:login:ip:203.0.113.7", limiter.key)
	})

	t.Run("blocks over budget and stops the chain", func(t *testing.T) {
		w, called := serve(&fakeLimiter{retryAfter: 1500 * time.Millisecond})
		require.Equal(t, http.StatusTooManyRequests, w.Code)
		require.False(t, *called, "handler called")
		assert.Equal(t, "2", w.Header().Get("Retry-After"))
	})

	t.Run("limiter failure lets the request through", func(t *testing.T) {
		resetFallback(t)
		w, called := serve(&fakeLimiter{err: errors.New("redis down")})
		assert.Equal(t, http.StatusOK, w.Code)
		assert.True(t, *called, "handler not called")
	})

	t.Run("limiter failure still limits, in memory", func(t *testing.T) {
		resetFallback(t)
		down := &fakeLimiter{err: errors.New("redis down")}
		for i := range LoginPerIP.Limit {
			w, _ := serve(down)
			require.Equal(t, http.StatusOK, w.Code, "request %d", i+1)
		}
		w, called := serve(down)
		assert.Equal(t, http.StatusTooManyRequests, w.Code)
		assert.False(t, *called, "handler called")
		assert.NotEmpty(t, w.Header().Get("Retry-After"))
	})
}

func resetFallback(t *testing.T) {
	t.Helper()
	saved := fallback
	fallback = newMemoryLimiter(time.Now)
	t.Cleanup(func() { fallback = saved })
}

func TestMemoryLimiter(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	m := newMemoryLimiter(func() time.Time { return now })

	for range 3 {
		ok, _ := m.Allow("k", 3, time.Minute)
		require.True(t, ok)
	}
	ok, retry := m.Allow("k", 3, time.Minute)
	assert.False(t, ok, "the fourth hit is over the limit")
	assert.Equal(t, time.Minute, retry)

	ok, _ = m.Allow("other", 3, time.Minute)
	assert.True(t, ok, "keys count separately")

	now = now.Add(time.Minute)
	ok, _ = m.Allow("k", 3, time.Minute)
	assert.True(t, ok, "a new window starts")

	for range 5 {
		m.Allow("k", 3, time.Minute)
	}
	m.Clear("k")
	ok, _ = m.Allow("k", 3, time.Minute)
	assert.True(t, ok, "cleared")
}

func TestMemoryLimiterStaysBounded(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	m := newMemoryLimiter(func() time.Time { return now })
	for i := range memoryMaxKeys + 10 {
		m.Allow(strconv.Itoa(i), 1, time.Hour)
	}
	assert.LessOrEqual(t, len(m.windows), memoryMaxKeys)
}
