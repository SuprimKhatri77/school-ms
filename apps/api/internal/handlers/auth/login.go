package auth

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
	"golang.org/x/crypto/bcrypt"
)

type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" trim:"-" binding:"required,max_bytes=72"`
}

// dummyPasswordHash is compared against when the email is unknown, so that path
// takes as long as a wrong password and response time doesn't reveal which emails exist.
var dummyPasswordHash = sync.OnceValue(func() []byte {
	hash, err := bcrypt.GenerateFromPassword([]byte("dummy-password-for-timing"), constants.PasswordHashCost)
	if err != nil {
		panic(err)
	}
	return hash
})

func (h *Handler) Login(c *gin.Context) {
	ctx := c.Request.Context()

	req, ok := validator.BindJSON[LoginRequest](c)
	if !ok {
		return
	}

	req.Email = utils.NormalizeEmail(req.Email)

	if !ratelimit.Check(c, h.Limiter, ratelimit.LoginPerAccount, ratelimit.AccountKey(c, req.Email)) {
		return
	}
	// A browser that has logged in to this account before skips the cap, so
	// whoever spends it can't lock the owner out.
	if !h.isKnownDevice(c, req.Email) &&
		!ratelimit.Check(c, h.Limiter, ratelimit.LoginPerAccountAnyIP, ratelimit.HashEmail(req.Email)) {
		return
	}

	rlog.Info(c, "login attempt")

	// Before the read, so a role change committed meanwhile revokes these tokens.
	loadedAt := time.Now()
	user, err := h.Store.GetUserByEmail(ctx, req.Email)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			_ = bcrypt.CompareHashAndPassword(dummyPasswordHash(), []byte(req.Password))
			rlog.Warn(c, "invalid credentials (user not found)")

			response.Error(c, http.StatusUnauthorized, constants.InvalidCredentials, "Invalid credentials")
			return
		}

		rlog.Error(c, "failed to fetch user", err)

		response.Internal(c)
		return
	}

	err = bcrypt.CompareHashAndPassword(
		[]byte(user.PasswordHash),
		[]byte(req.Password),
	)
	if err != nil {
		rlog.Warn(c, "invalid credentials (password mismatch)", "user_id", user.ID)

		response.Error(c, http.StatusUnauthorized, constants.InvalidCredentials, "Invalid credentials")
		return
	}

	rlog.Info(c, "password verified", "user_id", user.ID)
	h.upgradePasswordHash(c, user, req.Password)

	// Checked after the password, so only someone who knows it learns that the
	// account exists and isn't verified.
	if !user.EmailVerifiedAt.Valid {
		rlog.Warn(c, "login refused, email not verified", "user_id", user.ID)

		response.Error(c, http.StatusForbidden, constants.EmailNotVerified, "Verify your email before signing in. Check your inbox for the link")
		return
	}

	h.endImpersonation(c, "login")
	if err := session.Issue(c, h.Store, h.Config, user, loadedAt); err != nil {
		rlog.Error(c, "failed to issue session", err, "user_id", user.ID)

		response.Internal(c)
		return
	}

	h.rememberDevice(c, user.Email)
	rlog.Info(c, "login successful", "user_id", user.ID)

	response.OK(c, http.StatusOK, "logged in successfully", newUserResponse(user))
}

// upgradePasswordHash re-hashes a password stored at a lower bcrypt cost than
// new passwords get. Until then a wrong password for that account is answered
// faster than one for an unknown email (which is checked against a hash at
// the current cost), which would tell the two apart.
func (h *Handler) upgradePasswordHash(c *gin.Context, user db.User, password string) {
	cost, err := bcrypt.Cost([]byte(user.PasswordHash))
	if err != nil || cost >= constants.PasswordHashCost {
		return
	}
	requestID := c.GetString(constants.RequestIDKey)
	h.Jobs.Go("password hash upgrade", func(ctx context.Context) {
		newHash, err := bcrypt.GenerateFromPassword([]byte(password), constants.PasswordHashCost)
		if err == nil {
			err = h.Store.UpgradePasswordHash(ctx, db.UpgradePasswordHashParams{
				ID: user.ID, OldHash: user.PasswordHash, NewHash: string(newHash),
			})
		}
		if err != nil {
			slog.Error("failed to upgrade password hash", "request_id", requestID, "user_id", user.ID, "error", err)
		}
	})
}
