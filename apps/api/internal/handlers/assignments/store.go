package assignments

import (
	"github.com/suprimkhatri77/school-ms/api/internal/database"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// Conn is a database connection that can also begin transactions. A
// *pgxpool.Pool is the usual one; tests pass a pgx.Tx so their writes roll back.
type Conn interface {
	db.DBTX
	database.TxStarter
}

// Store is the database access for this package: single queries come from the
// embedded *db.Queries, and operations that must succeed or fail together run
// in a transaction on conn (see database.InTx).
type Store struct {
	*db.Queries
	conn Conn
}

// NewStore returns a Store on conn.
func NewStore(conn Conn) *Store {
	return &Store{Queries: db.New(conn), conn: conn}
}
