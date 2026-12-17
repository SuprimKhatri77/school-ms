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
	Permissions   []string  `json:"permissions"`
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
		Permissions:   constants.NormalizeRoles(row.Permissions),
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
	RoleEvents       []roleEvent       `json:"role_events"`
	PermissionEvents []permissionEvent `json:"permission_events"`
}

type permissionEvent struct {
	ID         string    `json:"id"`
	Permission string    `json:"permission"`
	Action     string    `json:"action"`
	ActorID    *string   `json:"actor_id,omitempty"`
	ActorName  *string   `json:"actor_name,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

func newUserDetail(user db.User, events []db.ListUserRoleEventsRow, permissionEvents []db.ListUserPermissionEventsRow) userDetail {
	detail := userDetail{
		userSummary: userSummary{
			ID:            uuidString(user.ID),
			Name:          user.Name,
			Email:         user.Email,
			Roles:         constants.NormalizeRoles(user.Roles),
			Permissions:   constants.NormalizeRoles(user.Permissions),
			ImageURL:      textPtr(user.ImageUrl),
			EmailVerified: user.EmailVerifiedAt.Valid,
			CreatedAt:     user.CreatedAt.Time,
		},
		RoleEvents:       make([]roleEvent, 0, len(events)),
		PermissionEvents: make([]permissionEvent, 0, len(permissionEvents)),
	}
	for _, e := range permissionEvents {
		event := permissionEvent{
			ID:         uuidString(e.ID),
			Permission: e.Permission,
			Action:     e.Action,
			ActorName:  textPtr(e.ActorName),
			CreatedAt:  e.CreatedAt.Time,
		}
		if e.ActorID.Valid {
			id := uuidString(e.ActorID)
			event.ActorID = &id
		}
		detail.PermissionEvents = append(detail.PermissionEvents, event)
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
