function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function walk(prev, deltaMax, min, max) {
  const jitter = (Math.random() - 0.5) * deltaMax;
  return clamp(prev + jitter, min, max);
}

/**
 * Generates a plausible multi-signal analytics batch (synthetic, but structured like prod telemetry).
 */
export function generateMetricBatch({ now = new Date() } = {}) {
  const t = now.getTime() / 1000;

  // Hidden "seasonality" + noise makes charts feel alive.
  const seasonal = 0.65 + 0.35 * Math.sin(t / 40);

  const state = globalThis.__rapSimState ?? {
    ordersPerSec: 85,
    p95LatencyMs: 165,
    errorRate: 0.008,
    activeUsers: 4200,
    queueDepth: 120,
  };

  state.ordersPerSec = walk(state.ordersPerSec, 18 * seasonal, 10, 220);
  state.p95LatencyMs = walk(state.p95LatencyMs, 35 * seasonal, 40, 900);
  state.errorRate = clamp(
    walk(state.errorRate, 0.004 * seasonal, 0.0005, 0.05),
    0.0005,
    0.05,
  );
  state.activeUsers = walk(state.activeUsers, 220 * seasonal, 500, 20000);
  state.queueDepth = walk(state.queueDepth, 60 * seasonal, 0, 5000);

  globalThis.__rapSimState = state;

  return {
    "orders.throughput_rps": Number(state.ordersPerSec.toFixed(2)),
    "latency.p95_ms": Math.round(state.p95LatencyMs),
    "errors.rate": Number(state.errorRate.toFixed(4)),
    "users.active": Math.round(state.activeUsers),
    "queue.depth": Math.round(state.queueDepth),
    "infra.cpu_util": Number(
      clamp(0.35 + state.p95LatencyMs / 1200 + Math.random() * 0.05, 0.05, 0.99).toFixed(
        3,
      ),
    ),
  };
}
