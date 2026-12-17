package app

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/require"
	db "github.com/suprimkhatri77/school-ms/api/internal/database/generated"
)

// truncatedTx begins a transaction, rolled back when the test ends, in which
// the tables (and, by CASCADE, everything referring to them) are empty.
//
// TRUNCATE locks its tables one at a time, while the other packages' tests
// insert into them in their own long transactions, so waiting for a lock here
// can deadlock with them. Instead it gives up on a lock it can't get quickly
// and starts over, never waiting while it holds some of them.
func truncatedTx(t *testing.T, pool *pgxpool.Pool, tables string) pgx.Tx {
	t.Helper()
	ctx := context.Background()
	for attempt := 1; ; attempt++ {
		tx, err := pool.Begin(ctx)
		require.NoError(t, err)
		_, err = tx.Exec(ctx, `SET LOCAL lock_timeout = '200ms'`)
		require.NoError(t, err)
		_, err = tx.Exec(ctx, `TRUNCATE `+tables+` CASCADE`)
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "55P03" && attempt < 50 {
			_ = tx.Rollback(ctx)
			time.Sleep(50 * time.Millisecond)
			continue
		}
		if err != nil {
			_ = tx.Rollback(ctx)
		}
		require.NoError(t, err)
		_, err = tx.Exec(ctx, `SET LOCAL lock_timeout = 0`)
		require.NoError(t, err)
		t.Cleanup(func() { _ = tx.Rollback(ctx) })
		return tx
	}
}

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
	// Start from a database with only a subject in it.
	tx := truncatedTx(t, pool, "institution, academic_years, programs, subjects")
	q := db.New(tx)
	_, err = q.CreateSubject(ctx, db.CreateSubjectParams{Code: "ONLY", Name: "Only subject", IsActive: true})
	require.NoError(t, err)

	require.NoError(t, seedSampleAcademics(ctx, tx, sampleAcademics{}, time.Now()))

	programs, err := q.ListPrograms(ctx)
	require.NoError(t, err)
	require.Empty(t, programs)
	_, err = q.GetInstitution(ctx)
	require.Error(t, err, "the institution must not be overwritten or created")
}

// The sample year is the Bikram Sambat year, picked by the date in Nepal: just
// before midnight UTC on 13 April 2026 it is already Baisakh 1, 2083 there.
func TestSeedCurrentYearFollowsTheBSYear(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	require.NoError(t, err)
	t.Cleanup(pool.Close)

	day := func(s string) time.Time {
		d, err := time.Parse(time.DateOnly, s)
		require.NoError(t, err)
		return d
	}
	for _, tc := range []struct {
		now                     time.Time
		name, start, split, end string
	}{
		{time.Date(2026, 4, 13, 23, 0, 0, 0, time.UTC), "2083", "2026-04-14", "2026-10-18", "2027-04-13"},
		{time.Date(2026, 4, 13, 18, 0, 0, 0, time.UTC), "2082", "2025-04-14", "2025-10-18", "2026-04-13"},
		{time.Date(2026, 12, 17, 9, 0, 0, 0, time.UTC), "2083", "2026-04-14", "2026-10-18", "2027-04-13"},
	} {
		t.Run(tc.now.String(), func(t *testing.T) {
			tx := truncatedTx(t, pool, "academic_years")

			year, terms, err := seedCurrentYear(ctx, db.New(tx), tc.now)
			require.NoError(t, err)
			require.Equal(t, tc.name, year.Name)
			require.Equal(t, day(tc.start), year.StartsOn.Time)
			require.Equal(t, day(tc.end), year.EndsOn.Time)
			require.Len(t, terms, 2)
			require.Equal(t, day(tc.split).AddDate(0, 0, -1), terms[0].EndsOn.Time)
			require.Equal(t, day(tc.split), terms[1].StartsOn.Time)
		})
	}
}
