package routes

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/academics"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/admissions"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/assignments"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/impersonation"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/users"
	"github.com/suprimkhatri77/school-ms/api/internal/middleware"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
)

const readyTimeout = 2 * time.Second

// APIPrefix is where every route is mounted.
const APIPrefix = "/api/v1"

// HealthPath is the liveness endpoint load balancers poll.
const HealthPath = APIPrefix + "/health"

// OwnLimitRoutes are the routes ("METHOD path") that set their own body limit
// and timeout, in place of the global BodyLimit and RequestTimeout (see
// middleware.Except).
var OwnLimitRoutes = []string{
	"PUT " + APIPrefix + admissions.DocumentPath,
	"POST " + APIPrefix + "/teacher" + assignments.FilesPath,
	"POST " + APIPrefix + "/student" + assignments.SubmissionFilesPath,
}

func Setup(r *gin.Engine, deps Deps) {
	router := r.Group(APIPrefix)

	router.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "Welcome to the API"})
	})

	// Liveness: the process is up. Load balancers should use this one, so a brief
	// database problem doesn't make them replace every container.
	router.GET("/health", func(c *gin.Context) {
		response.OK(c, http.StatusOK, "Server is up and running", nil)
	})

	router.GET("/ready", ready(deps.Pool, deps.Redis))

	setupAuthRoutes(router, deps, middleware.RequireAuth(deps.Config, deps.Redis))
	setupUserRoutes(router,
		&users.Handler{Store: users.NewStore(deps.Pool), Config: deps.Config, Revoker: deps.Redis},
		middleware.RequireAuth(deps.Config, deps.Redis),
	)
	setupAcademicRoutes(router,
		academics.NewHandler(academics.NewStore(deps.Pool)),
		middleware.RequireAuth(deps.Config, deps.Redis),
	)
	setupAdmissionRoutes(router,
		admissions.NewHandler(admissions.NewStore(deps.Pool), deps.Mailer, deps.Jobs, deps.fileStore(), deps.Redis, deps.Redis, deps.Config),
		middleware.RequireAuth(deps.Config, deps.Redis),
	)
	setupAssignmentRoutes(router,
		assignments.NewHandler(assignments.NewStore(deps.Pool), deps.fileStore(), deps.Redis, deps.Mailer, deps.Jobs, deps.Config),
		middleware.RequireAuth(deps.Config, deps.Redis),
	)
	setupImpersonationRoutes(router,
		&impersonation.Handler{Store: impersonation.NewStore(deps.Pool), Config: deps.Config, Revoker: deps.Redis},
		middleware.RequireAuth(deps.Config, deps.Redis),
	)
	if deps.Config.DocsEnabled {
		setupDocsRoutes(router, deps)
	}
}

// Pinger is a dependency that /ready checks.
type Pinger interface {
	Ping(ctx context.Context) error
}

// ready reports whether the API can reach its dependencies. Failures are logged
// rather than returned, since this endpoint is public.
func ready(dependencies ...Pinger) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), readyTimeout)
		defer cancel()

		for _, dependency := range dependencies {
			if err := dependency.Ping(ctx); err != nil {
				rlog.Error(c, "readiness check failed", err)
				response.Error(c, http.StatusServiceUnavailable, constants.ServiceUnavailable, "Service is not ready")
				return
			}
		}

		response.OK(c, http.StatusOK, "Service is ready", nil)
	}
}
