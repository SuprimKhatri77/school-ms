DROP TRIGGER trg_submission_files_file_deleted ON submission_files;
DROP TRIGGER trg_assignment_files_file_deleted ON assignment_files;
DROP TRIGGER trg_application_documents_file_replaced ON application_documents;
DROP TRIGGER trg_application_documents_file_deleted ON application_documents;
DROP FUNCTION queue_stored_file();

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

-- Dropping the tables fires no delete triggers: queue their files here.
INSERT INTO stored_file_deletions (storage_key)
SELECT storage_key FROM assignment_files
UNION ALL SELECT storage_key FROM submission_files
ON CONFLICT (storage_key) DO UPDATE SET delete_after = LEAST(stored_file_deletions.delete_after, NOW());

DROP VIEW stored_files_in_use;
DROP TABLE submission_files;
DROP TABLE assignment_submissions;
DROP TABLE assignment_files;
DROP TABLE assignments;
DROP FUNCTION school_wall_time(TIMESTAMPTZ);
DROP FUNCTION school_instant(TIMESTAMP);
DROP FUNCTION school_time_zone();
