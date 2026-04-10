# Realtime Analytics System

Production-style realtime backend that streams analytics metrics over WebSockets to many concurrent clients, with REST APIs for control and snapshots.

## Why this project idea
This implements a **live analytics dashboard** (recommended), which is data-heavy and demonstrates backend patterns commonly used in observability and BI systems:
- high-frequency event streams
- fan-out to many clients
- channel-based subscriptions
- REST + WebSocket hybrid APIs
- Redis pub/sub ready for horizontal scaling

## Tech stack and rationale
- **Backend:** Node.js + Express + `ws` (full control over protocol and performance)
- **Realtime transport:** WebSockets (`ws`)
- **Scaling layer:** Redis pub/sub via `ioredis` (optional fallback to in-process bus)
- **Storage:** in-memory bounded event store (fast demo; easy to swap for PostgreSQL/Timescale)
- **Frontend:** minimal HTML/JS dashboard for validation
- **Containerization:** Docker + docker-compose

## Architecture
- `server/src/index.ts`: composition root (creates stream, pub/sub, HTTP server, WebSocket gateway)
- `server/src/core/websocket-gateway.ts`: connection lifecycle, auth, subscriptions, broadcast routing, rate limit
- `server/src/services/pubsub.ts`: Redis-backed event bus (or in-process fallback)
- `server/src/services/stream-controller.ts`: start/stop generator loop
- `server/src/services/data-generator.ts`: synthetic analytics events
- `server/src/core/event-store.ts`: bounded in-memory historical snapshots
- `server/src/routes/*`: REST endpoints (`/data`, `/control/*`, `/health`)
- `server/src/public/index.html`: embedded dashboard client
- `client/index.html`: standalone client for multi-window testing

## REST vs WebSockets in this system
- REST is used for:
  - current health and control plane (`/api/health`, `/api/control/start`, `/api/control/stop`)
  - pull snapshots (`/api/data`)
- WebSockets are used for:
  - low-latency push updates (`/ws`)
  - channel subscribe/unsubscribe without reopening connections

## WebSocket protocol
### Server -> Client
```json
{ "type": "update", "channel": "traffic", "timestamp": "2026-01-01T00:00:00.000Z", "value": 1234, "nodeId": "123-abc" }
```

### Client -> Server
```json
{ "type": "subscribe", "channel": "traffic" }
```
```json
{ "type": "unsubscribe", "channel": "traffic" }
```
```json
{ "type": "ping" }
```

## Scaling model
- **Single instance:** in-process event bus broadcasts to local sockets
- **Multi-instance:** each node publishes to Redis channel; all nodes subscribe and fan-out to local sockets
- **Targeted fan-out:** per-client channel subscriptions (`traffic`, `errors`, `sales`)
- **Backpressure guard:** inbound socket message rate limiting (10 msg/sec per client)
- **Connection auth:** simple bearer/query token (`AUTH_TOKEN`)

## Run locally (without Docker)
1. Install dependencies:
   - `cd server`
   - `npm install`
2. Start Redis (optional but recommended):
   - `docker run --rm -p 6379:6379 redis:7-alpine`
3. Start server:
   - `cp .env.example .env` (optional)
   - `npm run dev`
4. Open dashboard:
   - [http://localhost:8080](http://localhost:8080)

## Run with Docker Compose
From project root:
- `docker compose up --build`
- Open [http://localhost:8080](http://localhost:8080)

## API reference
- `GET /api/health` -> server health, stream state, client count
- `GET /api/data?limit=50` -> per-channel snapshot history
- `POST /api/control/start` -> start event stream
- `POST /api/control/stop` -> stop event stream

## Testing multiple clients
- Open multiple browser tabs on [http://localhost:8080](http://localhost:8080)
- Open `client/index.html` in separate windows for more socket clients
- Run synthetic load test:
  - `cd server`
  - `npx tsx src/utils/load-test.ts 100 20000 ws://localhost:8080/ws?token=demo-token`

## Teaching notes
### How WebSocket connections are maintained
- HTTP upgrade performs handshake once.
- Server keeps each socket open in memory and tracks client state (subscriptions, rate limiter).
- Keepalive can be implemented with ping/pong; here `ping`/`pong` message type is included.

### How broadcasting works internally
- Incoming generated events are published to pub/sub.
- On every node, events are consumed and passed to the WebSocket gateway.
- Gateway checks each connected client's subscription set and sends only matching channels.

### Trade-offs vs polling
- WebSockets reduce latency and avoid constant request overhead.
- Polling is simpler and cache-friendly but wastes bandwidth and increases staleness.
- WebSockets require connection lifecycle handling and horizontal scaling strategy.

### Real-world challenges
- Connection limits and memory pressure with very high concurrency
- Cross-node state (presence/subscriptions) and sticky-session strategy
- Backpressure and slow-consumer management
- Ordering guarantees across distributed publishers
- AuthN/AuthZ hardening (JWT validation, key rotation, per-channel ACL)

## Project structure
```text
project/
  server/
  client/
  docker/
  README.md
```

## Production hardening next steps
- Persist events to PostgreSQL/TimescaleDB for durable history
- Add OpenTelemetry + Prometheus metrics
- Implement heartbeat and dead-connection detection
- Add structured logging + correlation IDs
- Add Kubernetes deployment with HPA and Redis Sentinel/Cluster
