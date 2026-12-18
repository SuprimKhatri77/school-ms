package cron

import (
	"context"
	"log/slog"
	"time"
)

const (
	// fileDeletionBatch is how many queued files one pass takes at a time.
	fileDeletionBatch = 50
	// fileDeletionBudget bounds one run; what's left waits for the next.
	fileDeletionBudget = 2 * time.Minute
	// fileDeleteTimeout bounds deleting one file.
	fileDeleteTimeout = 20 * time.Second
)

// FileQueue is the stored_file_deletions queue.
type FileQueue interface {
	ClaimDueStoredFileDeletions(ctx context.Context, maxRows int32) ([]string, error)
	DeleteStoredFileDeletion(ctx context.Context, storageKey string) error
}

// FileDeleter deletes stored files. Deleting one that isn't there succeeds.
type FileDeleter interface {
	DeletePrivate(ctx context.Context, key string) error
}

// deleteQueuedFiles deletes the files that are due from storage, then their
// queue rows. Claiming a file puts it off for a while, so another container
// skips it and a failed deletion is retried on a later run.
func deleteQueuedFiles(queue FileQueue, files FileDeleter) {
	ctx, cancel := context.WithTimeout(context.Background(), fileDeletionBudget)
	defer cancel()

	deleted, failed := 0, 0
	defer func() {
		if deleted > 0 || failed > 0 {
			slog.Info("deleted queued files", "deleted", deleted, "failed", failed)
		}
	}()
	for ctx.Err() == nil {
		keys, err := queue.ClaimDueStoredFileDeletions(ctx, fileDeletionBatch)
		if err != nil {
			slog.Error("failed to claim queued file deletions", "error", err)
			return
		}
		for _, key := range keys {
			if deleteQueuedFile(ctx, queue, files, key) {
				deleted++
			} else {
				failed++
			}
		}
		if len(keys) < fileDeletionBatch {
			return
		}
	}
}

func deleteQueuedFile(ctx context.Context, queue FileQueue, files FileDeleter, key string) bool {
	fileCtx, cancel := context.WithTimeout(ctx, fileDeleteTimeout)
	defer cancel()
	if err := files.DeletePrivate(fileCtx, key); err != nil {
		slog.Error("failed to delete stored file, will retry", "storage_key", key, "error", err)
		return false
	}
	if err := queue.DeleteStoredFileDeletion(ctx, key); err != nil {
		// Deleted from storage; the next try finds nothing there and drops the row.
		slog.Error("failed to remove deleted file from the queue", "storage_key", key, "error", err)
	}
	return true
}
