-- Queues a stored file for deletion delay_seconds from now (by the database's
-- clock, which the job compares against). A key already queued keeps the
-- earlier time.
-- name: QueueStoredFileDeletion :exec
INSERT INTO stored_file_deletions (storage_key, delete_after)
VALUES (@storage_key, NOW() + make_interval(secs => @delay_seconds::INT))
ON CONFLICT (storage_key) DO UPDATE
SET delete_after = LEAST(stored_file_deletions.delete_after, EXCLUDED.delete_after);

-- Makes an upload whose row may not have been saved due now, unless a row does
-- point to it after all (its save committed although the caller saw an error).
-- name: QueueUnsavedUploadDeletion :exec
INSERT INTO stored_file_deletions (storage_key)
SELECT @storage_key::TEXT
WHERE NOT EXISTS (SELECT 1 FROM application_documents WHERE storage_key = @storage_key::TEXT)
ON CONFLICT (storage_key) DO UPDATE SET delete_after = NOW()
WHERE NOT EXISTS (SELECT 1 FROM application_documents WHERE storage_key = EXCLUDED.storage_key);

-- Takes a file off the queue: it is in use after all.
-- name: UnqueueStoredFileDeletion :exec
DELETE FROM stored_file_deletions WHERE storage_key = $1;

-- Takes up to max_rows files that are due and puts each off until a retry
-- would be due, so another container running the job skips them and a failed
-- deletion is tried again later: 10 minutes after the first attempt, growing
-- to a day. A key a row still points to is never taken: that would be a bug
-- elsewhere, and deleting the file would lose a document.
-- name: ClaimDueStoredFileDeletions :many
UPDATE stored_file_deletions d
SET attempts = d.attempts + 1,
    delete_after = NOW() + make_interval(mins => 10 * LEAST(d.attempts + 1, 144))
FROM (
  SELECT q.storage_key FROM stored_file_deletions q
  WHERE q.delete_after <= NOW()
    AND NOT EXISTS (SELECT 1 FROM application_documents a WHERE a.storage_key = q.storage_key)
  ORDER BY q.delete_after
  LIMIT @max_rows
  FOR UPDATE OF q SKIP LOCKED
) due
WHERE d.storage_key = due.storage_key
RETURNING d.storage_key;

-- name: DeleteStoredFileDeletion :exec
DELETE FROM stored_file_deletions WHERE storage_key = $1;
