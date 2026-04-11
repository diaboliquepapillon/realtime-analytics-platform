import { publishMetricBatch, buildMetricMessage } from "./simulator.js";
import { createStreamState } from "./streamState.js";

export function createStreamController({
  log,
  redis,
  channels,
  tickMs,
}) {
  const streamState = createStreamState();
  let desiredRunning = true;

  async function publishOne() {
    const msg = buildMetricMessage();
    await publishMetricBatch(redis, channels.metrics, msg);
  }

  async function start() {
    desiredRunning = true;
    if (streamState.isRunning()) return;
    log.info({ tickMs }, "stream started");
    streamState.startTimer(() => {
      publishOne().catch((err) => log.error({ err }, "stream tick failed"));
    }, tickMs);
  }

  function stop() {
    desiredRunning = false;
    streamState.stopTimer();
    log.info("stream stopped");
  }

  async function handleControlMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || msg.v !== 1 || msg.type !== "control") return;

    if (msg.action === "start") {
      desiredRunning = true;
      await start();
    } else if (msg.action === "stop") {
      stop();
    } else if (msg.action === "status") {
      // no-op here; HTTP can read desiredRunning via getter
    }
  }

  return {
    desiredRunning: () => desiredRunning,
    start,
    stop,
    handleControlMessage,
    publishOne,
  };
}
