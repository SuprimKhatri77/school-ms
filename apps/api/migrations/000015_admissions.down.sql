DROP TABLE application_events;
DROP TABLE application_documents;
DROP TABLE applications;
DROP TABLE admission_round_documents;
DROP TABLE admission_round_fields;

-- Back to checking sections only (as in 000010).
CREATE OR REPLACE FUNCTION check_program_advances_by_fixed() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.advances_by IS DISTINCT FROM OLD.advances_by AND EXISTS (
    SELECT 1 FROM sections s JOIN program_levels l ON l.id = s.program_level_id
    WHERE l.program_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'a program with sections cannot change how it advances'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'programs_advances_by_fixed';
  END IF;
  RETURN NEW;
END $$;

DROP TABLE admission_rounds;
DROP FUNCTION check_admission_round_term();
