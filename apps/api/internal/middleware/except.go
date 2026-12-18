package middleware

import (
	"slices"

	"github.com/gin-gonic/gin"
)

// Except runs mw on every route but the ones listed, by method and gin's full
// path ("PUT /api/v1/things/:id"). It lets a route replace a global middleware
// with its own, such as an upload route with a larger body limit. Other
// methods on the same path keep mw.
func Except(routes []string, mw gin.HandlerFunc) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.FullPath() != "" && slices.Contains(routes, c.Request.Method+" "+c.FullPath()) {
			c.Next()
			return
		}
		mw(c)
	}
}
