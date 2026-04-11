import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { bearerAuth } from "../middleware/auth.js";
import { healthRouter } from "./routes/health.js";
import { dataRouter } from "./routes/data.js";
import { controlRouter } from "./routes/control.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp({ config, pool, redis, log }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "32kb" }));

  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 600,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  const auth = bearerAuth({ apiToken: config.apiToken });

  app.get("/health", healthRouter({ pool, redis }));

  app.get("/data", auth, dataRouter({ pool }));
  app.post("/control", auth, controlRouter({ redis, channels: config.channels, log }));

  // Minimal demo UI (portfolio-friendly): open http://localhost:8080/
  app.use(
    express.static(path.join(__dirname, "..", "..", "..", "client"), {
      extensions: ["html"],
    }),
  );

  app.get("/meta", (_req, res) => {
    res.status(200).json({
      v: 1,
      service: "realtime-analytics-platform",
      endpoints: {
        health: "GET /health",
        data: "GET /data?limit=50 (auth)",
        control: "POST /control {action:start|stop} (auth)",
        websocket: "WS /ws?token=...",
        ui: "GET / (static demo client)",
      },
    });
  });

  return app;
}
