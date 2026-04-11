-- Idempotent schema for local/dev/prod bootstrap
CREATE TABLE IF NOT EXISTS metric_batches (
  event_id UUID PRIMARY KEY,
  ts TIMESTAMPTZ NOT NULL,
  metrics JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_metric_batches_ts_desc ON metric_batches (ts DESC);
