-- Stored files waiting to be deleted from file storage (Cloudinary). A job
-- deletes the ones that are due and then their rows, retrying later when the
-- storage service fails. Files are queued here rather than deleted inline, so
-- a row removed by a cascade (a draft deleted, a document taken off a round's
-- form) never leaves its file behind, and an upload is queued before it starts
-- and taken off when its row is saved, so one that is never saved is cleaned up
-- too.
CREATE TABLE stored_file_deletions (
  storage_key   TEXT PRIMARY KEY CHECK (btrim(storage_key) <> ''),
  delete_after  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts      INT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stored_file_deletions_due ON stored_file_deletions (delete_after);

-- Each stored file belongs to one row (keys are random). The deletion job also
-- looks keys up here, to never delete a file a row still points to.
CREATE UNIQUE INDEX idx_application_documents_storage_key ON application_documents (storage_key);

-- Queues the file of an application document that was deleted or replaced. A
-- key already queued (an upload's own entry) becomes due now.
CREATE FUNCTION queue_application_document_file() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO stored_file_deletions (storage_key) VALUES (OLD.storage_key)
  ON CONFLICT (storage_key) DO UPDATE SET delete_after = LEAST(stored_file_deletions.delete_after, NOW());
  RETURN NULL;
END $$;

CREATE TRIGGER trg_application_documents_file_deleted AFTER DELETE ON application_documents
FOR EACH ROW EXECUTE FUNCTION queue_application_document_file();

CREATE TRIGGER trg_application_documents_file_replaced AFTER UPDATE OF storage_key ON application_documents
FOR EACH ROW WHEN (OLD.storage_key IS DISTINCT FROM NEW.storage_key)
EXECUTE FUNCTION queue_application_document_file();
