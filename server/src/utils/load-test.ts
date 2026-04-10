import WebSocket from "ws";

const clientCount = Number(process.argv[2] || 25);
const durationMs = Number(process.argv[3] || 15000);
const url = process.argv[4] || "ws://localhost:8080/ws?token=demo-token";

let messages = 0;
const clients: WebSocket[] = [];

for (let i = 0; i < clientCount; i += 1) {
  const ws = new WebSocket(url);
  ws.on("message", () => {
    messages += 1;
  });
  clients.push(ws);
}

setTimeout(() => {
  clients.forEach((c) => c.close());
  const mps = (messages / (durationMs / 1000)).toFixed(2);
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ clientCount, durationMs, messages, messagesPerSecond: Number(mps) }, null, 2));
  process.exit(0);
}, durationMs);
