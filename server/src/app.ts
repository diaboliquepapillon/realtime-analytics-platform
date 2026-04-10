import cors from "cors";
import express from "express";
import { EventStore } from "./core/event-store";
import { dataRoutes } from "./routes/data-routes";
import { controlRoutes } from "./routes/control-routes";
import { healthRoutes } from "./routes/health-routes";
import { StreamController } from "./services/stream-controller";

export function createApp(
  store: EventStore,
  stream: StreamController,
  getWsStats: () => { connectedClients: number },
  startedAt: string,
  nodeId: string
) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use("/api", dataRoutes(store));
  app.use("/api", controlRoutes(stream));
  app.use(
    "/api",
    healthRoutes(() => ({
      startedAt,
      nodeId,
      streamRunning: stream.isRunning(),
      ...getWsStats()
    }))
  );

  app.use(express.static("src/public"));

  return app;
}
