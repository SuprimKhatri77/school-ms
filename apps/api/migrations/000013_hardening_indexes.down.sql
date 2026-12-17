DROP INDEX idx_user_permission_events_actor;
DROP INDEX idx_user_role_events_actor;

DROP INDEX idx_enrollments_section;
CREATE INDEX idx_enrollments_section ON enrollments (section_id) WHERE status = 'active';
