package impersonation

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/suprimkhatri77/school-ms/api/internal/constants"
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
	"github.com/suprimkhatri77/school-ms/api/internal/session"
)

var (
	// ErrNoPermission means the actor may not impersonate anyone: not a
	// superadmin, and not an admin granted impersonate. Read from the database,
	// so a permission removed a minute ago counts.
	ErrNoPermission = errors.New("actor may not impersonate")
	// ErrSelf means the actor picked themselves.
	ErrSelf = errors.New("cannot impersonate yourself")
	// ErrTargetNotAllowed means the target ranks too high: a superadmin, or an
	// admin when the actor isn't a superadmin.
	ErrTargetNotAllowed = errors.New("target cannot be impersonated by this actor")
)

// Conn is a database connection that can also begin transactions.
type Conn interface {
	db.DBTX
	database.TxStarter
}

// Store is the database access for impersonation.
type Store struct {
	*db.Queries
	conn Conn
}

func NewStore(conn Conn) *Store {
	return &Store{Queries: db.New(conn), conn: conn}
}

// StartParams describe a new impersonation.
type StartParams struct {
	ActorID   pgtype.UUID
	TargetID  pgtype.UUID
	Reason    string
	IP        pgtype.Text
	UserAgent pgtype.Text
}

// Started is a new impersonation, with what signing its token needs.
type Started struct {
	Session db.ImpersonationSession
	Actor   db.User
	Target  db.User
	// LoadedAt is just before the users were read: the token's issue time, so
	// a role change committed after the read still revokes it.
	LoadedAt time.Time
	// Replaced are the actor's earlier impersonations this one ended; their
	// tokens still need revoking.
	Replaced []pgtype.UUID
}

// start checks the rules and records the impersonation, ending any other the
// actor has running. Both users are locked until it commits: a role or
// permission change to either waits and then ends this session, and the
// actor's next start waits and then replaces it, so an actor never has two.
func (s *Store) start(ctx context.Context, p StartParams) (Started, error) {
	var out Started
	err := database.InTx(ctx, s.conn, func(q *db.Queries) error {
		out.LoadedAt = time.Now()

		actor, err := q.GetUserForImpersonating(ctx, p.ActorID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNoPermission
		}
		if err != nil {
			return fmt.Errorf("load actor: %w", err)
		}
		if !constants.CanImpersonate(actor.Roles, actor.Permissions) {
			return ErrNoPermission
		}
		if p.TargetID == p.ActorID {
			return ErrSelf
		}

		// pgx.ErrNoRows passes through, so the handler can answer 404.
		target, err := q.GetUserForShare(ctx, p.TargetID)
		if err != nil {
			return err
		}
		if !constants.MayImpersonateTarget(actor.Roles, target.Roles) {
			return ErrTargetNotAllowed
		}

		replaced, err := q.EndActiveImpersonations(ctx, db.EndActiveImpersonationsParams{
			ActorID:   p.ActorID,
			EndReason: pgtype.Text{String: "replaced", Valid: true},
		})
		if err != nil {
			return fmt.Errorf("end earlier impersonations: %w", err)
		}

		sess, err := q.CreateImpersonationSession(ctx, db.CreateImpersonationSessionParams{
			ActorID:    p.ActorID,
			TargetID:   p.TargetID,
			Reason:     p.Reason,
			TtlSeconds: session.ImpersonationTTL.Seconds(),
			Ip:         p.IP,
			UserAgent:  p.UserAgent,
		})
		if err != nil {
			return fmt.Errorf("create impersonation: %w", err)
		}

		out.Session, out.Actor, out.Target, out.Replaced = sess, actor, target, replaced
		return nil
	})
	return out, err
}
