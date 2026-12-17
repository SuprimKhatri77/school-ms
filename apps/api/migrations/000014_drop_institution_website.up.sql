-- The app serves one school and its public pages are the school's website, so
-- a link to "the school's website" has no meaning.
ALTER TABLE institution DROP COLUMN website;
