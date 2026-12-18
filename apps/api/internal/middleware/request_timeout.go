package middleware

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// RequestTimeout puts a deadline on the request context, so a database or
// service that stops answering fails the request instead of holding it open.
// Handlers get it through c.Request.Context(); background jobs have their own.
func RequestTimeout(d time.Duration) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), d)
		defer cancel()
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	}
}

// longRequestWriteGrace is how long past the request deadline the response may
// still be written, so the error for a request that ran out of time gets out.
const longRequestWriteGrace = 15 * time.Second

// LongRequest gives a route more time than the server and RequestTimeout allow
// by default, for an upload over a slow connection: d to read the request and
// to finish, and a little longer to write the response. Mount it after the
// authentication middleware, so only signed-in callers get the extra time, and
// leave the route out of the global RequestTimeout (see Except).
func LongRequest(d time.Duration) gin.HandlerFunc {
	timeout := RequestTimeout(d)
	return func(c *gin.Context) {
		rc := http.NewResponseController(c.Writer)
		now := time.Now()
		// These fail only where the writer has no connection, as in tests.
		_ = rc.SetReadDeadline(now.Add(d))
		_ = rc.SetWriteDeadline(now.Add(d + longRequestWriteGrace))
		timeout(c)
	}
}
