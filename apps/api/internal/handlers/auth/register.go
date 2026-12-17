package auth

import (
	"context"
	"errors"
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
	"github.com/suprimkhatri77/school-ms/api/internal/rlog"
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
// The answer is the same whether or not the address already has an account, so
// the form can't be used to find out who has one: both paths hash the password
// and try the insert, and the emails go out after the response. The owner of an
// existing account gets an email instead.
//
// What this can't hide: someone who registers an address with a password of
// their own can then try logging in with it, and a new account answers
// "verify your email" where an existing one says "invalid credentials". That
// probe is limited per IP and emails the address's owner either way.
func (h *Handler) Register(c *gin.Context) {
	req, ok := validator.BindJSON[RegisterRequest](c)
	if !ok {
		return
	}
	req.Email = utils.NormalizeEmail(req.Email)

	passwordHash, err := bcrypt.GenerateFromPassword([]byte(req.Password), constants.PasswordHashCost)
	if err != nil {
		rlog.Error(c, "failed to hash password", err)
		response.Internal(c)
		return
	}

	user, err := h.Store.CreateUser(c.Request.Context(), db.CreateUserParams{
		Name:         req.Name,
		Email:        req.Email,
		PasswordHash: string(passwordHash),
		// No roles: applying for admission or being given access by an admin adds them.
		Roles: []string{},
	})
	switch {
	case database.IsUniqueViolation(err):
		rlog.Info(c, "registration for an address that has an account")
		h.sendInBackground(c, "existing account email", func(ctx context.Context) error {
			return h.notifyExistingAccount(ctx, req.Email)
		})
	case err != nil:
		rlog.Error(c, "failed to create user", err)
		response.Internal(c)
		return
	default:
		rlog.Info(c, "registration successful", "user_id", user.ID)
		// If sending fails, the user can ask for a new link from the login page.
		h.sendInBackground(c, "verification email", func(ctx context.Context) error {
			return h.sendVerificationEmail(ctx, user)
		})
	}

	response.OK(c, http.StatusCreated, "Check your inbox for a link to verify your email", nil)
}

// notifyExistingAccount tells the owner of an address that someone tried to
// register with it.
//
// An unverified account gets a link that sets a new password rather than a
// verification link. Verifying would keep the password of whoever started the
// account, so registering someone's address first and waiting for them to
// sign up would take their account over.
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

	var message email.Message
	if user.EmailVerifiedAt.Valid {
		base := strings.TrimRight(h.Config.FrontendURL, "/")
		message, err = email.AccountExistsEmail(user.Email, user.Name, base+"/auth/login", base+"/auth/forgot-password")
	} else {
		var link string
		if link, err = h.newPasswordResetLink(ctx, user); err != nil {
			return err
		}
		message, err = email.AccountPendingEmail(user.Email, link, h.Config.PasswordResetTTL)
	}
	if err != nil {
		return err
	}
	return h.Mailer.Send(ctx, message)
}
