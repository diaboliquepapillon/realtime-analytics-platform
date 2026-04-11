import { listRecentBatches } from "../../services/history.js";

export function dataRouter({ pool }) {
  return async function data(req, res) {
    const limit = req.query.limit;
    const rows = await listRecentBatches(pool, { limit });
    res.json({
      v: 1,
      type: "historical_snapshot",
      timestamp: new Date().toISOString(),
      count: rows.length,
      batches: rows,
    });
  };
}
