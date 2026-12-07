CREATE TABLE IF NOT EXISTS artist_store_settings (
 artist_id TEXT PRIMARY KEY,
 claim_id TEXT NOT NULL,
 url TEXT NOT NULL,
 enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
 revision INTEGER NOT NULL CHECK (revision >= 1),
 updated_at TEXT NOT NULL
);
