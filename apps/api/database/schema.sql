CREATE TABLE IF NOT EXISTS trust_reports (
 id BIGSERIAL PRIMARY KEY,
 owner_hash TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 result JSONB NOT NULL
);
ALTER TABLE trust_reports ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS reports_owner ON trust_reports(owner_hash,id DESC);

-- One shared counter for all browsers, file types and API workers.
CREATE TABLE IF NOT EXISTS trustscan_budget (
 singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
 stopped INTEGER NOT NULL DEFAULT 0 CHECK (stopped IN (0, 1))
);
INSERT INTO trustscan_budget (singleton) VALUES (1) ON CONFLICT (singleton) DO NOTHING;
