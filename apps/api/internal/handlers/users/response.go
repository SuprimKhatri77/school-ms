package users

import (
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// userSummary is a row in the admin user list. It matches AdminUserSchema in
// @repo/types.
type userSummary struct {
	ID            string    `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	Roles         []string  `json:"roles"`
	ImageURL      *string   `json:"image_url,omitempty"`
	EmailVerified bool      `json:"email_verified"`
	CreatedAt     time.Time `json:"created_at"`
}

func newUserSummary(row db.ListUsersRow) userSummary {
	return userSummary{
		ID:            uuidString(row.ID),
		Name:          row.Name,
		Email:         row.Email,
		Roles:         constants.NormalizeRoles(row.Roles),
		ImageURL:      textPtr(row.ImageUrl),
		EmailVerified: row.EmailVerifiedAt.Valid,
		CreatedAt:     row.CreatedAt.Time,
	}
}

type roleEvent struct {
	ID        string    `json:"id"`
	Role      string    `json:"role"`
	Action    string    `json:"action"`
	ActorID   *string   `json:"actor_id,omitempty"`
	ActorName *string   `json:"actor_name,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// userDetail is one user for the admin area. It matches AdminUserDetailSchema
// in @repo/types.
type userDetail struct {
	userSummary
	RoleEvents []roleEvent `json:"role_events"`
}

func newUserDetail(user db.User, events []db.ListUserRoleEventsRow) userDetail {
	detail := userDetail{
		userSummary: userSummary{
			ID:            uuidString(user.ID),
			Name:          user.Name,
			Email:         user.Email,
			Roles:         constants.NormalizeRoles(user.Roles),
			ImageURL:      textPtr(user.ImageUrl),
			EmailVerified: user.EmailVerifiedAt.Valid,
			CreatedAt:     user.CreatedAt.Time,
		},
		RoleEvents: make([]roleEvent, 0, len(events)),
	}
	for _, e := range events {
		event := roleEvent{
			ID:        uuidString(e.ID),
			Role:      e.Role,
			Action:    e.Action,
			ActorName: textPtr(e.ActorName),
			CreatedAt: e.CreatedAt.Time,
		}
		if e.ActorID.Valid {
			id := uuidString(e.ActorID)
			event.ActorID = &id
		}
		detail.RoleEvents = append(detail.RoleEvents, event)
	}
	return detail
}

func uuidString(id pgtype.UUID) string {
	return uuid.UUID(id.Bytes).String()
}

func textPtr(t pgtype.Text) *string {
	if !t.Valid {
		return nil
	}
	return &t.String
}
