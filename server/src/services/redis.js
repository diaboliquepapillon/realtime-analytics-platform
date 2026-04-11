import Redis from "ioredis";

export function createRedis(url, log) {
  const redis = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  redis.on("error", (err) => log.error({ err }, "Redis error"));
  redis.on("connect", () => log.info("Redis connected"));

  return redis;
}

export function createSubscriber(url, log) {
  const sub = new Redis(url, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
  });

  sub.on("error", (err) => log.error({ err }, "Redis subscriber error"));
  sub.on("connect", () => log.info("Redis subscriber connected"));

  return sub;
}
