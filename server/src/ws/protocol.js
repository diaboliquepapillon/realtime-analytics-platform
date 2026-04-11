export function safeJsonParse(raw) {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

export function buildWelcome({ clientId, instanceId }) {
  return {
    v: 1,
    type: "welcome",
    clientId,
    serverInstanceId: instanceId,
    timestamp: new Date().toISOString(),
    topics: {
      note:
        "Subscribe to metric topics (rooms). Use '*' for all topics. Example topics: orders.throughput_rps, latency.p95_ms",
    },
  };
}

export function buildUpdate({ topic, timestamp, payload, eventId }) {
  return {
    v: 1,
    type: "update",
    topic,
    timestamp,
    eventId,
    payload,
  };
}

export function buildError(message, details) {
  return { v: 1, type: "error", message, details };
}

export function buildPong() {
  return { v: 1, type: "pong", timestamp: new Date().toISOString() };
}
