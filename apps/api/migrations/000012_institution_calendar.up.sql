-- Which calendar the app shows dates in: Bikram Sambat (bs), the official
-- calendar in Nepal and the default, or Gregorian (ad). Dates are always
-- stored and sent as Gregorian; this only changes how they are shown and
-- picked.
ALTER TABLE institution
  ADD COLUMN calendar TEXT NOT NULL DEFAULT 'bs' CHECK (calendar IN ('bs', 'ad'));
