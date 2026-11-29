-- One row per address. The first sign-up wins: a second one with the same address changes nothing.
CREATE TABLE signups (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,   -- trimmed and lower-cased
  ref TEXT NOT NULL DEFAULT '', -- ?ref= from the page URL (a-z, 0-9, - and _), '' when there was none
  plan TEXT NOT NULL DEFAULT '',-- which button led to the form, e.g. "Waitlist: Cloud"
  page TEXT NOT NULL DEFAULT '',-- the page origin the form was on
  created_at TEXT NOT NULL      -- ISO 8601, UTC, set by the Worker
);
CREATE INDEX signups_ref ON signups (ref);
