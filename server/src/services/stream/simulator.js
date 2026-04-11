import { newEventId } from "../history.js";
import { generateMetricBatch } from "./metricsModel.js";

export function buildMetricMessage() {
  const ts = new Date();
  const metrics = generateMetricBatch({ now: ts });
  return {
    v: 1,
    type: "metric_batch",
    eventId: newEventId(),
    timestamp: ts.toISOString(),
    source: "synthetic_ingest",
    metrics,
  };
}

export async function publishMetricBatch(redis, channel, msg) {
  await redis.publish(channel, JSON.stringify(msg));
}
