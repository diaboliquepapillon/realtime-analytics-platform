import http from "node:http";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { createApp } from "./http/createApp.js";
import { createPool, applySchema } from "./services/db.js";
import { createRedis, createSubscriber } from "./services/redis.js";
import { insertMetricBatch } from "./services/history.js";
import { createWsHub } from "./ws/wsHub.js";
import { createStreamController } from "./services/stream/controller.js";

function safeParseJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function main() {
  const config = loadConfig();
  const log = createLogger(config);

  const pool = await createPool(config.databaseUrl, log);
  await applySchema(pool, log);

  const redis = createRedis(config.redisUrl, log);
  const sub = createSubscriber(config.redisUrl, log);

  const app = createApp({ config, pool, redis, log });
  const server = http.createServer(app);

  const { broadcastMetricBatch } = createWsHub({
    server,
    log,
    config,
    apiToken: config.apiToken,
  });

  async function handleMetricMessage(raw) {
    const msg = safeParseJson(raw);
    if (!msg || msg.v !== 1 || msg.type !== "metric_batch") return;

    try {
      await insertMetricBatch(pool, {
        eventId: msg.eventId,
        ts: msg.timestamp,
        metrics: msg.metrics,
      });
    } catch (err) {
      log.error({ err }, "failed to persist metric batch");
    }

    broadcastMetricBatch(msg);
  }

  let streamController = null;

  if (config.simulatorMode === "embedded") {
    streamController = createStreamController({
      log,
      redis,
      channels: config.channels,
      tickMs: config.stream.tickMs,
    });
  }

  sub.on("message", (channel, raw) => {
    if (channel === config.channels.metrics) {
      handleMetricMessage(raw).catch((err) =>
        log.error({ err }, "metric message handler failed"),
      );
      return;
    }

    if (channel === config.channels.control) {
      if (config.simulatorMode === "embedded" && streamController) {
        streamController.handleControlMessage(raw).catch((err) =>
          log.error({ err }, "control handler failed"),
        );
      } else {
        const msg = safeParseJson(raw);
        if (msg?.type === "control") {
          log.debug(
            { msg },
            "control received (external simulator mode; worker owns execution)",
          );
        }
      }
    }
  });

  await sub.subscribe(config.channels.metrics, config.channels.control);
  log.info(
    { channels: [config.channels.metrics, config.channels.control] },
    "Redis subscriber ready",
  );

  if (config.simulatorMode === "embedded") {
    await streamController.start();
    log.info("embedded simulator started");
  }

  server.listen(config.port, () => {
    log.info({ port: config.port }, "HTTP+WS listening");
  });

  async function shutdown(signal) {
    log.info({ signal }, "shutting down");
    try {
      if (streamController) streamController.stop();
      await new Promise((resolve) => server.close(resolve));
    } catch (err) {
      log.error({ err }, "shutdown error");
    } finally {
      try {
        await sub.quit();
      } catch {}
      try {
        await redis.quit();
      } catch {}
      try {
        await pool.end();
      } catch {}
    }
  }

  process.on("SIGINT", () => shutdown("SIGINT").then(() => process.exit(0)));
  process.on("SIGTERM", () => shutdown("SIGTERM").then(() => process.exit(0)));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
