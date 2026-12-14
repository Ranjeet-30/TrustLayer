CREATE TABLE IF NOT EXISTS trust_reports (
 id BIGSERIAL PRIMARY KEY,
 owner_hash TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 result JSONB NOT NULL
);
ALTER TABLE trust_reports ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS reports_owner ON trust_reports(owner_hash,id DESC);
