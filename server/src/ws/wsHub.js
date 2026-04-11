import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import {
  buildError,
  buildPong,
  buildUpdate,
  buildWelcome,
  safeJsonParse,
} from "./protocol.js";

function nowMinuteBucket() {
  return Math.floor(Date.now() / 60_000);
}

export function createWsHub({
  server,
  log,
  config,
  apiToken,
}) {
  const wss = new WebSocketServer({ noServer: true });

  /** @type {Map<any, {id: string, topics: Set<string>, minute: number, inbound: number, authed: boolean}>} */
  const clients = new Map();

  function send(ws, obj) {
    if (ws.readyState !== ws.OPEN) return;
    ws.send(JSON.stringify(obj));
  }

  function broadcastMetricBatch(msg) {
    const metrics = msg.metrics || {};
    const ts = msg.timestamp;
    const eventId = msg.eventId;

    for (const [ws, meta] of clients.entries()) {
      if (!meta.authed) continue;
      if (meta.topics.size === 0) continue;

      for (const [topic, value] of Object.entries(metrics)) {
        const interested =
          meta.topics.has("*") || meta.topics.has(topic);
        if (!interested) continue;

        send(
          ws,
          buildUpdate({
            topic,
            timestamp: ts,
            eventId,
            payload: { value },
          }),
        );
      }
    }
  }

  server.on("upgrade", (req, socket, head) => {
    try {
      const host = req.headers.host || "localhost";
      const url = new URL(req.url || "/", `http://${host}`);

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      const token =
        url.searchParams.get("token") ||
        (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

      if (!token || token !== apiToken) {
        socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } catch (err) {
      log.error({ err }, "upgrade failed");
      socket.destroy();
    }
  });

  wss.on("connection", (ws) => {
    if (clients.size >= config.stream.maxClients) {
      send(ws, buildError("server_busy", { maxClients: config.stream.maxClients }));
      ws.close(1013, "server busy");
      return;
    }

    const clientId = randomUUID();
    clients.set(ws, {
      id: clientId,
      topics: new Set(),
      minute: nowMinuteBucket(),
      inbound: 0,
      authed: true, // token validated at upgrade; optional secondary app-level auth could go here
    });

    send(ws, buildWelcome({ clientId, instanceId: config.instanceId }));
    log.info({ clientId, clients: clients.size }, "ws connected");

    ws.on("message", (data) => {
      const meta = clients.get(ws);
      if (!meta) return;

      const m = nowMinuteBucket();
      if (m !== meta.minute) {
        meta.minute = m;
        meta.inbound = 0;
      }
      meta.inbound += 1;
      if (meta.inbound > config.stream.maxInboundPerMinute) {
        send(ws, buildError("rate_limited", { limit: config.stream.maxInboundPerMinute }));
        ws.close(1008, "rate limited");
        return;
      }

      const raw = data.toString("utf8");
      const parsed = safeJsonParse(raw);
      if (!parsed.ok) {
        send(ws, buildError("invalid_json"));
        return;
      }

      const msg = parsed.value;
      if (!msg || msg.v !== 1) {
        send(ws, buildError("bad_message", { hint: "expected v: 1" }));
        return;
      }

      if (msg.type === "ping") {
        send(ws, buildPong());
        return;
      }

      if (msg.type === "subscribe") {
        const topics = Array.isArray(msg.topics) ? msg.topics : [];
        for (const t of topics) {
          if (typeof t === "string" && t.length > 0 && t.length < 120) {
            meta.topics.add(t);
          }
        }
        send(ws, {
          v: 1,
          type: "subscribed",
          topics: [...meta.topics],
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (msg.type === "unsubscribe") {
        const topics = Array.isArray(msg.topics) ? msg.topics : [];
        for (const t of topics) meta.topics.delete(t);
        send(ws, {
          v: 1,
          type: "unsubscribed",
          topics: [...meta.topics],
          timestamp: new Date().toISOString(),
        });
        return;
      }

      send(ws, buildError("unknown_type", { type: msg.type }));
    });

    ws.on("close", () => {
      clients.delete(ws);
      log.info({ clientId, clients: clients.size }, "ws disconnected");
    });

    ws.on("error", (err) => {
      log.warn({ err, clientId }, "ws error");
    });
  });

  return { wss, broadcastMetricBatch };
}
