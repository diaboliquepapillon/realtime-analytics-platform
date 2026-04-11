import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load `server/.env` if present (keeps secrets out of repo root).
dotenv.config({ path: path.join(__dirname, "..", ".env") });

function readEnv(name, fallback = undefined) {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

export function loadConfig() {
  const port = Number(readEnv("PORT", "8080"));
  const apiToken = readEnv("API_TOKEN", "dev-token-change-me");
  const databaseUrl = readEnv(
    "DATABASE_URL",
    "postgres://analytics:analytics@localhost:5432/analytics",
  );
  const redisUrl = readEnv("REDIS_URL", "redis://localhost:6379");
  const simulatorMode = readEnv("SIMULATOR_MODE", "embedded"); // embedded | external
  const instanceId = readEnv("INSTANCE_ID", randomUUID());
  const logLevel = readEnv("LOG_LEVEL", "info");

  if (!Number.isFinite(port)) {
    throw new Error("Invalid PORT");
  }
  if (simulatorMode !== "embedded" && simulatorMode !== "external") {
    throw new Error("SIMULATOR_MODE must be embedded|external");
  }

  return {
    port,
    apiToken,
    databaseUrl,
    redisUrl,
    simulatorMode,
    instanceId,
    logLevel,
    channels: {
      metrics: readEnv("REDIS_CHANNEL_METRICS", "analytics:metrics"),
      control: readEnv("REDIS_CHANNEL_CONTROL", "analytics:control"),
    },
    stream: {
      tickMs: Number(readEnv("STREAM_TICK_MS", "2000")),
      maxClients: Number(readEnv("WS_MAX_CLIENTS", "5000")),
      maxInboundPerMinute: Number(readEnv("WS_MAX_INBOUND_PER_MIN", "120")),
    },
  };
}
