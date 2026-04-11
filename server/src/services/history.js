import { randomUUID } from "node:crypto";

export async function insertMetricBatch(pool, { eventId, ts, metrics }) {
  await pool.query(
    `
    INSERT INTO metric_batches (event_id, ts, metrics)
    VALUES ($1, $2, $3::jsonb)
    ON CONFLICT (event_id) DO NOTHING
    `,
    [eventId, ts, JSON.stringify(metrics)],
  );
}

export async function listRecentBatches(pool, { limit }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 500);
  const res = await pool.query(
    `
    SELECT event_id, ts, metrics
    FROM metric_batches
    ORDER BY ts DESC
    LIMIT $1
    `,
    [safeLimit],
  );
  return res.rows.map((r) => ({
    eventId: r.event_id,
    timestamp: r.ts.toISOString(),
    metrics: r.metrics,
  }));
}

export function newEventId() {
  return randomUUID();
}
