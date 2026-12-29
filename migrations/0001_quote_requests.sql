CREATE TABLE IF NOT EXISTS quote_requests (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 name TEXT NOT NULL,
 company TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL,
 phone TEXT NOT NULL,
 pickup TEXT NOT NULL,
 delivery TEXT NOT NULL,
 load_type TEXT NOT NULL,
 weight INTEGER NOT NULL CHECK(weight>0),
 pickup_date TEXT NOT NULL,
 delivery_date TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','quoted','won','lost')),
 notification_status TEXT NOT NULL DEFAULT 'pending',
 acknowledgement_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX IF NOT EXISTS idx_quote_status ON quote_requests(status,created_at);
