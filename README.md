# Realtime Analytics Platform

## 1. Project Title

**Realtime Analytics Platform** — Live metric streaming over WebSockets with Redis-backed horizontal fan-out, PostgreSQL historical storage, and a minimal dashboard client.

## 2. Overview

This project implements a **reference-style realtime analytics backend**: a worker produces structured metric batches, publishes them to **Redis pub/sub**, and API instances **persist** batches to **PostgreSQL** while **pushing** filtered updates to subscribed WebSocket clients. It addresses the gap between **durable history** (REST) and **low-latency live views** (WebSockets) without pretending Redis is a system of record. The outcome is a credible portfolio artifact that mirrors how teams split **ingestion, bus, API, and UI** in production systems.

## 3. Key Features

- **WebSocket gateway** with token-based handshake (`GET /ws?token=...`), topic subscriptions, and per-connection inbound limits.
- **Targeted fan-out**: clients subscribe to metric topics (or `*`) instead of receiving global broadcasts.
- **Redis pub/sub** for cross-process delivery so multiple API instances can receive the same metric stream.
- **PostgreSQL persistence** of metric batches with idempotent inserts suitable for multi-writer demos.
- **REST control plane** to start/stop the synthetic stream via Redis control messages (split worker/API in Docker).
- **Operational endpoints**: `GET /health` (database and Redis checks), `GET /meta` (service map).
- **Rate-limited REST** (`express-rate-limit`) and structured logging (`pino`).
- **Load helper**: CLI script to open many WebSocket clients and count `update` messages.
- **Netlify-ready static client**: `netlify.toml` publishes `client/`; production deployments typically pair this with a separately hosted API.

## 4. Tech Stack

**Backend**

- Node.js (ES modules), Express, `ws` (WebSocket server)
- `ioredis` (Redis)
- `pg` (PostgreSQL)

**Data & messaging**

- PostgreSQL 16 (historical batches)
- Redis 7 (pub/sub channels for metrics and control)

**Frontend**

- Static HTML/CSS/JS (`client/`), served by the API in development

**Infrastructure & tooling**

- Docker Compose (`docker/docker-compose.yml`)
- Netlify static hosting config (`netlify.toml`)

## 5. Architecture / Approach

A **worker** (or embedded timer in `SIMULATOR_MODE=embedded`) generates **metric batches** on a fixed tick and publishes JSON to a Redis channel (default `analytics:metrics`). Every **API** process subscribes to that channel. On each message, the API:

1. **Writes** the batch to Postgres using an idempotent pattern (`ON CONFLICT` on `event_id`) so duplicate delivery does not corrupt history.
2. **Fans out** WebSocket `update` messages only to clients whose topic subscriptions match.

Control commands use a separate Redis channel (`analytics:control`). In **external** mode (Compose), the worker owns the simulator; the API forwards `POST /control` to Redis so the worker starts or stops generation—closer to how ingestion and serving are separated in production.

**Design choices:** Redis pub/sub for cheap cross-instance fan-in; Postgres for queryable history; explicit WebSocket protocol version field (`v`) for forward compatibility; minimal UI to validate reconnect and subscription behavior under load.

## 6. Installation & Setup

**Prerequisites**

- Node.js **20+**
- PostgreSQL **16+** and Redis **7+** (local installs or Docker)

**Clone and install**

```bash
git clone https://github.com/diaboliquepapillon/realtime-analytics-platform.git
cd realtime-analytics-platform/server
npm install
```

**Environment**

```bash
cp .env.example .env
# Edit .env: DATABASE_URL, REDIS_URL, API_TOKEN as needed.
```

Ensure the Postgres database and credentials match `DATABASE_URL`.

## 7. Usage

**Run API only (embedded simulator — simplest local path)**

```bash
cd server
npm run dev
```

Open `http://localhost:8080/` and use the token from `API_TOKEN` when connecting the WebSocket client.

**Run split worker + API (closer to production topology)**

Terminal A — API in external mode (no embedded timer driving Redis publish from this process for metrics; worker publishes):

```bash
cd server
SIMULATOR_MODE=external npm run dev
```

Terminal B — worker:

```bash
cd server
npm run worker
```

**Docker Compose (Postgres + Redis + worker + API)**

```bash
cd docker
docker compose up --build
```

Default token in Compose: `dev-token-change-me` (see `docker/docker-compose.yml`).

**REST examples**

```bash
curl -s http://localhost:8080/health
curl -s -H "Authorization: Bearer dev-token-change-me" "http://localhost:8080/data?limit=20"
curl -s -X POST http://localhost:8080/control \
  -H "Authorization: Bearer dev-token-change-me" \
  -H "Content-Type: application/json" \
  -d '{"action":"stop"}'
```

**WebSocket load simulation**

```bash
cd server
API_TOKEN=dev-token-change-me node scripts/fake-clients.js --clients 200 --seconds 30
```

**Netlify (dashboard only)**

Connect the repository in Netlify; `netlify.toml` sets `publish = "client"`. Host the `server` elsewhere and point the UI to that API/WSS origin if not same-origin.

## 8. Results / Output

- **`GET /health`**: JSON with service status plus dependency checks (Postgres and Redis connectivity).
- **WebSocket**: After subscribe, clients receive `update` messages with `topic`, `timestamp`, `eventId`, and `payload` (numeric metric values for dashboard rows).
- **`GET /data`**: Authenticated JSON list of recent persisted batches for historical inspection.
- **`fake-clients.js`**: Prints aggregate counts (e.g., total `update` messages received and implied throughput over the run) for quick regression of fan-out under many connections.

Exact throughput depends on hardware, `STREAM_TICK_MS`, subscription breadth, and client count.

## 9. Key Learnings

- **Separation of concerns**: durable history (Postgres) and realtime transport (Redis + WebSockets) solve different problems; combining them naively creates false guarantees.
- **Idempotency at the boundary**: multi-instance delivery and retries make **`event_id` deduplication** necessary before claiming “exactly-once” semantics.
- **Fan-out cost dominates** at scale: topic-filtered sends beat blind broadcast but still require careful backpressure and observability.
- **Redis pub/sub is ephemeral**: subscribers that are offline miss messages—acceptable for “latest metrics,” unacceptable for billing or audit trails.
- **Operations matter as much as features**: health checks, rate limits, and graceful shutdown paths are what differentiate demos from credible systems.

## 10. Future Improvements

- Replace synthetic worker with **OTel / Prometheus**-compatible ingestion and schema-defined metric types.
- Add **JWT** (short-lived) and **per-tenant topic ACLs** for WebSocket subscriptions.
- Introduce **Kafka or NATS** where replay, ordering, or higher durability is required than Redis pub/sub.
- **Horizontal autoscaling** probes on connection count and Redis lag; optional **sticky sessions** or **shared subscription registry** for very large socket counts.
- Expand the dashboard with **charts**, alert thresholds, and **E2E tests** for the WebSocket protocol.

## License

Specify a license (e.g., MIT) if you intend open redistribution; omit if the repository is presentation-only.
