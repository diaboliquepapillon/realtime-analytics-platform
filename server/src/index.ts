import http from "http";
import { env } from "./config/env";
import { createApp } from "./app";
import { EventStore } from "./core/event-store";
import { WebSocketGateway } from "./core/websocket-gateway";
import { DataGenerator } from "./services/data-generator";
import { EventPubSub } from "./services/pubsub";
import { StreamController } from "./services/stream-controller";

async function main() {
  const startedAt = new Date().toISOString();
  const nodeId = `${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

  const store = new EventStore(env.maxEventsInMemory);
  const pubsub = new EventPubSub();
  await pubsub.init();

  const stream = new StreamController(new DataGenerator(nodeId), pubsub, env.streamIntervalMs);
  let ws: WebSocketGateway | null = null;
  const app = createApp(store, stream, () => ws?.getStats() ?? { connectedClients: 0 }, startedAt, nodeId);
  const server = http.createServer(app);
  ws = new WebSocketGateway(server, store);

  pubsub.onEvent((event) => ws.ingest(event));
  stream.start();

  server.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] listening on :${env.port}, ws path ${env.wsPath}`);
  });

  const shutdown = async () => {
    stream.stop();
    ws.close();
    await pubsub.shutdown();
    server.close(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("fatal startup error", error);
  process.exit(1);
});
