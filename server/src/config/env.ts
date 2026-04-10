export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 8080),
  wsPath: process.env.WS_PATH || "/ws",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  useRedis: (process.env.USE_REDIS || "true").toLowerCase() === "true",
  streamIntervalMs: Number(process.env.STREAM_INTERVAL_MS || 1000),
  maxEventsInMemory: Number(process.env.MAX_EVENTS_IN_MEMORY || 5000),
  authToken: process.env.AUTH_TOKEN || "demo-token"
};
