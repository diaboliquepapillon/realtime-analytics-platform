/**
 * Lightweight load generator: opens N websocket clients, subscribes, counts messages.
 *
 * Usage:
 *   API_TOKEN=dev-token-change-me node scripts/fake-clients.js --clients 200 --seconds 30
 */
import WebSocket from "ws";

function arg(name, fallback) {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return fallback;
  return process.argv[idx + 1] ?? fallback;
}

const clients = Number(arg("--clients", "50"));
const seconds = Number(arg("--seconds", "20"));
const token = process.env.API_TOKEN || "dev-token-change-me";
const host = process.env.HOST || "localhost:8080";

let updates = 0;
const started = Date.now();

function connect(i) {
  const ws = new WebSocket(`ws://${host}/ws?token=${encodeURIComponent(token)}`);

  ws.on("open", () => {
    ws.send(
      JSON.stringify({ v: 1, type: "subscribe", topics: ["*"], client: `fake-${i}` }),
    );
  });

  ws.on("message", (buf) => {
    const msg = JSON.parse(buf.toString("utf8"));
    if (msg.type === "update") updates += 1;
  });

  ws.on("close", () => {});
  ws.on("error", () => {});
}

for (let i = 0; i < clients; i += 1) connect(i);

setTimeout(() => {
  const elapsed = (Date.now() - started) / 1000;
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        clients,
        seconds: elapsed,
        updates,
        updatesPerClient: updates / clients,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}, seconds * 1000);
