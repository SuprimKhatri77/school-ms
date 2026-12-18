package routes

import (
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/suprimkhatri77/school-ms/api/internal/background"
	"github.com/suprimkhatri77/school-ms/api/internal/cloudinary"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/email"
	"github.com/suprimkhatri77/school-ms/api/internal/handlers/admissions"
	"github.com/suprimkhatri77/school-ms/api/internal/redisstore"
)

// Deps are what the routes need from the app.
type Deps struct {
	Config  *config.Config
	Queries *db.Queries
	Pool    *pgxpool.Pool
	Redis   *redisstore.Client
	Mailer  email.Mailer
	Jobs    *background.Runner
	// Cloudinary keeps applicants' documents. It's nil when Cloudinary isn't
	// configured, and then uploads answer 503.
	Cloudinary *cloudinary.Client
}

// fileStore is deps.Cloudinary as an admissions.FileStore: a nil interface,
// not one holding a nil pointer, when there's no client.
func (d Deps) fileStore() admissions.FileStore {
	if d.Cloudinary == nil {
		return nil
	}
	return d.Cloudinary
}
