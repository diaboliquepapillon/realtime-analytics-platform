export function controlRouter({ redis, channels, log }) {
  return async function control(req, res) {
    const action = req.body?.action;
    if (action !== "start" && action !== "stop") {
      return res.status(400).json({
        error: "bad_request",
        message: "body.action must be 'start' or 'stop'",
      });
    }

    const msg = { v: 1, type: "control", action, ts: new Date().toISOString() };
    await redis.publish(channels.control, JSON.stringify(msg));
    log.info({ action }, "published stream control");

    return res.json({
      v: 1,
      type: "control_accepted",
      action,
      timestamp: new Date().toISOString(),
      note:
        "Control is distributed via Redis pub/sub. If SIMULATOR_MODE=external, the worker consumes it.",
    });
  };
}
