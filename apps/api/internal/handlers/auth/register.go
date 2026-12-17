package auth

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/email"
	"github.com/suprimkhatri77/school-ms/api/internal/ratelimit"
	"github.com/suprimkhatri77/school-ms/api/internal/response"
	"github.com/suprimkhatri77/school-ms/api/internal/utils"
	"github.com/suprimkhatri77/school-ms/api/internal/validator"
	"golang.org/x/crypto/bcrypt"
)

type RegisterRequest struct {
	Name     string `json:"name" binding:"required,min=2,max=50,person_name"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" trim:"-" binding:"required,not_blank,min=8,max_bytes=72"`
}

// Register creates an account and emails a verification link. It doesn't log
// the user in: login is refused until the address is verified.
//
// Everything after validation happens in the background, and the answer is the
// same whether or not the address already has an account, so the form can't be
// used to find out who has one. The owner of an existing account gets an email
// instead (or a fresh verification link, if they never verified).
func (h *Handler) Register(c *gin.Context) {
	req, ok := validator.BindJSON[RegisterRequest](c)
	if !ok {
		return
	}
	req.Email = utils.NormalizeEmail(req.Email)

	h.sendInBackground(c, "registration", func(ctx context.Context) error {
		return h.register(ctx, req)
	})

	response.OK(c, http.StatusCreated, "Check your inbox for a link to verify your email", nil)
}

func (h *Handler) register(ctx context.Context, req *RegisterRequest) error {
	passwordHash, err := bcrypt.GenerateFromPassword([]byte(req.Password), constants.PasswordHashCost)
	if err != nil {
		return err
	}

	user, err := h.Store.CreateUser(ctx, db.CreateUserParams{
		Name:         req.Name,
		Email:        req.Email,
		PasswordHash: string(passwordHash),
		// No roles: applying for admission or being given access by an admin adds them.
		Roles: []string{},
	})
	if database.IsUniqueViolation(err) {
		return h.notifyExistingAccount(ctx, req.Email)
	}
	if err != nil {
		return err
	}

	slog.Info("registration successful", "user_id", user.ID)
	// If sending fails, the user can ask for a new link from the login page.
	return h.sendVerificationEmail(ctx, user)
}

// notifyExistingAccount tells the owner of an address that someone tried to
// register with it. An unverified owner gets a new verification link instead,
// which is what they most likely came for.
func (h *Handler) notifyExistingAccount(ctx context.Context, emailAddress string) error {
	if !ratelimit.Allowed(ctx, h.Limiter, ratelimit.RegisterPerEmail, ratelimit.HashEmail(emailAddress)) {
		return nil
	}

	user, err := h.Store.GetUserByEmail(ctx, emailAddress)
	if errors.Is(err, pgx.ErrNoRows) {
		// Deleted between the insert and now.
		return nil
	}
	if err != nil {
		return err
	}

	if !user.EmailVerifiedAt.Valid {
		return h.sendVerificationEmail(ctx, user)
	}

	base := strings.TrimRight(h.Config.FrontendURL, "/")
	message, err := email.AccountExistsEmail(user.Email, user.Name, base+"/auth/login", base+"/auth/forgot-password")
	if err != nil {
		return err
	}
	return h.Mailer.Send(ctx, message)
}
