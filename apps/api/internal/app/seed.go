package app

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/config"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"golang.org/x/crypto/bcrypt"
)

type seedUser struct {
	Name     string
	Email    string
	Password string
	Roles    []string
}

// Seed inserts demo users (idempotent). Used by cmd/seed.
// Passwords must be set via SEED_ADMIN_PASSWORD and SEED_MEMBER_PASSWORD.
func Seed(ctx context.Context) error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("config: %w", err)
	}

	initLogger(cfg)

	conn, err := initDB(ctx, cfg)
	if err != nil {
		return err
	}
	defer conn.Close()

	queries := db.New(conn.Pool)

	adminPassword, err := requireSeedPassword(cfg, "SEED_ADMIN_PASSWORD")
	if err != nil {
		return err
	}
	memberPassword, err := requireSeedPassword(cfg, "SEED_MEMBER_PASSWORD")
	if err != nil {
		return err
	}

	users := []seedUser{
		{
			Name:     envOr("SEED_ADMIN_NAME", "Admin User"),
			Email:    envOr("SEED_ADMIN_EMAIL", "admin@example.com"),
			Password: adminPassword,
			// The installation's owner: the only role that can make more admins.
			Roles: []string{constants.RoleAdmin, constants.RoleSuperAdmin},
		},
		{
			Name:     envOr("SEED_MEMBER_NAME", "Member User"),
			Email:    envOr("SEED_MEMBER_EMAIL", "member@example.com"),
			Password: memberPassword,
			// A signed-up account with no access yet, like a new registration.
			Roles: []string{},
		},
	}

	if strings.EqualFold(users[0].Email, users[1].Email) {
		return fmt.Errorf("SEED_ADMIN_EMAIL and SEED_MEMBER_EMAIL must be different")
	}

	for _, u := range users {
		if err := upsertSeedUser(ctx, queries, u); err != nil {
			return err
		}
	}

	if !cfg.IsRelease() {
		if err := seedDemoAcademics(ctx, conn, queries, memberPassword); err != nil {
			return err
		}
	}

	slog.Info("seed complete",
		"admin_email", users[0].Email,
		"member_email", users[1].Email,
	)
	return nil
}

// seedDemoAcademics adds a demo teacher and student (with the member's
// password) and a sample school and university program for them. Never in
// release mode: a real installation starts empty.
func seedDemoAcademics(ctx context.Context, conn *database.DB, queries *db.Queries, password string) error {
	demo := []seedUser{
		{Name: "Demo Teacher", Email: "teacher@example.com", Password: password, Roles: []string{constants.RoleTeacher}},
		{Name: "Demo Student", Email: "student@example.com", Password: password, Roles: []string{constants.RoleStudent}},
	}
	ids := make([]pgtype.UUID, 0, len(demo))
	for _, u := range demo {
		if err := upsertSeedUser(ctx, queries, u); err != nil {
			return err
		}
		user, err := queries.GetUserByEmail(ctx, u.Email)
		if err != nil {
			return fmt.Errorf("lookup %s: %w", u.Email, err)
		}
		// An existing account is left as it is, so it may lack the role the
		// sample sections need it to have.
		if !constants.HasAnyRole(user.Roles, u.Roles...) {
			slog.Warn("demo user lacks its role, skipping the sample academic structure", "email", user.Email, "role", u.Roles[0])
			return nil
		}
		ids = append(ids, user.ID)
	}
	return seedSampleAcademics(ctx, conn.Pool, sampleAcademics{teacherID: ids[0], studentID: ids[1]}, time.Now())
}

func upsertSeedUser(ctx context.Context, queries *db.Queries, u seedUser) error {
	u.Email = utils.NormalizeEmail(u.Email)

	existing, err := queries.GetUserByEmail(ctx, u.Email)
	if err == nil {
		slog.Info("seed user already exists, skipping", "email", existing.Email, "roles", existing.Roles)
		return nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("lookup %s: %w", u.Email, err)
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(u.Password), constants.PasswordHashCost)
	if err != nil {
		return fmt.Errorf("hash password for %s: %w", u.Email, err)
	}

	created, err := queries.CreateUser(ctx, db.CreateUserParams{
		Name:         u.Name,
		Email:        u.Email,
		PasswordHash: string(hash),
		Roles:        constants.NormalizeRoles(u.Roles),
		ImageUrl:     pgtype.Text{Valid: false},
	})
	if err != nil {
		if database.IsUniqueViolation(err) {
			slog.Info("seed user already exists (concurrent), skipping", "email", u.Email)
			return nil
		}
		return fmt.Errorf("create %s: %w", u.Email, err)
	}

	// Whoever runs the seed chose these addresses, so there's nothing to confirm.
	if err := queries.MarkEmailVerified(ctx, created.ID); err != nil {
		return fmt.Errorf("verify %s: %w", u.Email, err)
	}

	slog.Info("seeded user", "email", created.Email, "roles", created.Roles, "id", created.ID)
	return nil
}

// requireSeedPassword rejects the public placeholder passwords from .env.example
// in release mode, where they would create a real admin with a known password.
func requireSeedPassword(cfg *config.Config, key string) (string, error) {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return "", fmt.Errorf("%s is required (set it in .env.local before running seed)", key)
	}
	if cfg.IsRelease() && strings.HasPrefix(v, "change-me") {
		return "", fmt.Errorf("%s is still a placeholder value", key)
	}
	return v, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
