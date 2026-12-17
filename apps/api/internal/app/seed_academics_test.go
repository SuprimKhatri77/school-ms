package app

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/require"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// The sample seed must leave a database alone once anything academic is set
// up, even when no program exists yet.
func TestSeedSampleAcademicsSkipsExistingData(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	require.NoError(t, err)
	t.Cleanup(pool.Close)
	tx, err := pool.Begin(ctx)
	require.NoError(t, err)
	t.Cleanup(func() { _ = tx.Rollback(ctx) })
	q := db.New(tx)

	// Start from a database with only a subject in it.
	_, err = tx.Exec(ctx, `TRUNCATE institution, academic_years, programs, subjects CASCADE`)
	require.NoError(t, err)
	_, err = q.CreateSubject(ctx, db.CreateSubjectParams{Code: "ONLY", Name: "Only subject", IsActive: true})
	require.NoError(t, err)

	require.NoError(t, seedSampleAcademics(ctx, tx, sampleAcademics{}, time.Now()))

	programs, err := q.ListPrograms(ctx)
	require.NoError(t, err)
	require.Empty(t, programs)
	_, err = q.GetInstitution(ctx)
	require.Error(t, err, "the institution must not be overwritten or created")
}
