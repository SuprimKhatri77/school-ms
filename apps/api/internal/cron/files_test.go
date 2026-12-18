package cron

import (
	"context"
	"errors"
	"fmt"
	"testing"

	"github.com/stretchr/testify/assert"
)

// fakeQueue hands out its keys in batches, as the query does, and keeps the
// ones removed.
type fakeQueue struct {
	due     []string
	claims  int
	removed []string
}

func (q *fakeQueue) ClaimDueStoredFileDeletions(_ context.Context, maxRows int32) ([]string, error) {
	q.claims++
	n := min(int(maxRows), len(q.due))
	batch := q.due[:n]
	q.due = q.due[n:]
	return batch, nil
}

func (q *fakeQueue) DeleteStoredFileDeletion(_ context.Context, key string) error {
	q.removed = append(q.removed, key)
	return nil
}

// fakeFiles fails for the keys in fail.
type fakeFiles struct {
	fail    map[string]bool
	deleted []string
}

func (f *fakeFiles) DeletePrivate(_ context.Context, key string) error {
	if f.fail[key] {
		return errors.New("storage down")
	}
	f.deleted = append(f.deleted, key)
	return nil
}

func TestDeleteQueuedFiles(t *testing.T) {
	t.Run("deletes each file, then its queue row, and keeps the row of a failure", func(t *testing.T) {
		queue := &fakeQueue{due: []string{"a", "b", "c"}}
		files := &fakeFiles{fail: map[string]bool{"b": true}}
		deleteQueuedFiles(queue, files)
		assert.Equal(t, []string{"a", "c"}, files.deleted)
		assert.Equal(t, []string{"a", "c"}, queue.removed, "a failed file stays queued for a retry")
		assert.Equal(t, 1, queue.claims, "a short batch means nothing more is due")
	})

	t.Run("claims batches until one comes back short", func(t *testing.T) {
		queue := &fakeQueue{}
		for i := range fileDeletionBatch + 3 {
			queue.due = append(queue.due, fmt.Sprintf("key-%d", i))
		}
		files := &fakeFiles{}
		deleteQueuedFiles(queue, files)
		assert.Len(t, files.deleted, fileDeletionBatch+3)
		assert.Equal(t, 2, queue.claims)
	})
}
