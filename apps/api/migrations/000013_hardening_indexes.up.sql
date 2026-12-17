-- A section's enrollment list with no status filter (the default view), and the
-- RESTRICT check when a section is deleted, couldn't use the partial index on
-- active rows and scanned the whole (student_id, section_id) index instead.
DROP INDEX idx_enrollments_section;
CREATE INDEX idx_enrollments_section ON enrollments (section_id, status);

-- ON DELETE SET NULL on actor_id made deleting a user scan both audit tables.
CREATE INDEX idx_user_role_events_actor ON user_role_events (actor_id);
CREATE INDEX idx_user_permission_events_actor ON user_permission_events (actor_id);
