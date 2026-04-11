import WebSocket from "ws";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const url = process.env.WS_URL || "ws://localhost:8080/ws";
const clients = Number(process.env.CLIENTS || "200");
const durationSec = Number(process.env.DURATION_SEC || "15");
const token = process.env.API_TOKEN || "dev-token-change-me";

let updates = 0;

async function main() {
  const sockets = [];
  const start = Date.now();

  for (let i = 0; i < clients; i += 1) {
    const wsUrl = new URL(url);
    wsUrl.searchParams.set("token", token);

    const ws = new WebSocket(wsUrl.toString());
    sockets.push(ws);

    ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString("utf8"));
        if (msg?.type === "update") updates += 1;
      } catch {
        // ignore
      }
    });

    await new Promise((resolve, reject) => {
      ws.once("open", resolve);
      ws.once("error", reject);
    });

    ws.send(JSON.stringify({ v: 1, type: "subscribe", topics: ["*"] }));
    ws.send(JSON.stringify({ v: 1, type: "ping" }));

    if (i % 25 === 0) await sleep(5);
  }

  // eslint-disable-next-line no-console
  console.log(`connected ${clients} clients; collecting for ${durationSec}s...`);
  await sleep(durationSec * 1000);

  for (const ws of sockets) {
    try {
      ws.close();
    } catch {}
  }

  const elapsed = (Date.now() - start) / 1000;
  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        clients,
        elapsedSec: elapsed,
        updateMessages: updates,
        updatesPerSec: updates / elapsed,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
