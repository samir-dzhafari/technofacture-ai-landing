-- Each kind has a separate logical record: session, snapshot, request, job, event.
-- Contacts exist only in request records; snapshots and events never contain contacts.
CREATE TABLE IF NOT EXISTS diagnostic_records (
 id text PRIMARY KEY,
 kind text NOT NULL CHECK (kind IN ('session','snapshot','request','job','event','rate')),
 owner text NOT NULL,
 data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS diagnostic_records_kind_owner ON diagnostic_records(kind, owner);
