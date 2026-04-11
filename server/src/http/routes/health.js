export function healthRouter({ pool, redis }) {
  return async function health(req, res) {
    const result = {
      ok: true,
      timestamp: new Date().toISOString(),
      checks: {},
    };

    try {
      await pool.query("SELECT 1");
      result.checks.postgres = "ok";
    } catch (err) {
      result.ok = false;
      result.checks.postgres = "error";
      result.checks.postgresError = String(err?.message || err);
    }

    try {
      const pong = await redis.ping();
      result.checks.redis = pong === "PONG" ? "ok" : "unexpected";
      if (pong !== "PONG") result.ok = false;
    } catch (err) {
      result.ok = false;
      result.checks.redis = "error";
      result.checks.redisError = String(err?.message || err);
    }

    res.status(result.ok ? 200 : 503).json(result);
  };
}
