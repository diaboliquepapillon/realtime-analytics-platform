import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { createRedis, createSubscriber } from "./services/redis.js";
import { createStreamController } from "./services/stream/controller.js";

async function main() {
  const config = loadConfig();
  const log = createLogger({ ...config, instanceId: `${config.instanceId}-worker` });

  const redis = createRedis(config.redisUrl, log);
  const sub = createSubscriber(config.redisUrl, log);

  const streamController = createStreamController({
    log,
    redis,
    channels: config.channels,
    tickMs: config.stream.tickMs,
  });

  sub.on("message", (channel, raw) => {
    if (channel !== config.channels.control) return;
    streamController.handleControlMessage(raw).catch((err) =>
      log.error({ err }, "control handler failed"),
    );
  });

  await sub.subscribe(config.channels.control);
  await streamController.start();
  log.info("worker simulator running");

  async function shutdown(signal) {
    log.info({ signal }, "worker shutting down");
    streamController.stop();
    try {
      await sub.quit();
    } catch {}
    try {
      await redis.quit();
    } catch {}
  }

  process.on("SIGINT", () => shutdown("SIGINT").then(() => process.exit(0)));
  process.on("SIGTERM", () => shutdown("SIGTERM").then(() => process.exit(0)));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
