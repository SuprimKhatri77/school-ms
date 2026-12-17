package rlog

import (
	"log/slog"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
)

func attrs(c *gin.Context, extra ...any) []any {
	a := []any{
		"path", c.FullPath(),
		"method", c.Request.Method,
		"ip", c.ClientIP(),
	}
	if v, ok := c.Get(constants.RequestIDKey); ok {
		if s, ok := v.(string); ok && s != "" {
			a = append(a, "request_id", s)
		}
	}
	if v, ok := c.Get(constants.UserIDKey); ok {
		if s, ok := v.(string); ok && s != "" {
			a = append(a, "actor_id", s)
		}
	}
	// During an impersonation actor_id is the user being viewed; this is who
	// is actually behind the request.
	if s := c.GetString(constants.ImpersonatorIDKey); s != "" {
		a = append(a, "impersonator_id", s)
	}
	return append(a, extra...)
}

func Error(c *gin.Context, msg string, err error, extra ...any) {
	a := attrs(c, extra...)
	a = append(a, "error", err)
	slog.Error(msg, a...)
}

func Warn(c *gin.Context, msg string, extra ...any) {
	slog.Warn(msg, attrs(c, extra...)...)
}

func Info(c *gin.Context, msg string, extra ...any) {
	slog.Info(msg, attrs(c, extra...)...)
}

func Debug(c *gin.Context, msg string, extra ...any) {
	slog.Debug(msg, attrs(c, extra...)...)
}
