import { IncomingMessage } from "http";
import WebSocket, { WebSocketServer } from "ws";
import { SocketRateLimiter } from "./rate-limiter";
import { EventStore } from "./event-store";
import { env } from "../config/env";
import { AnalyticsEvent, Channel, ClientInboundMessage, ServerOutboundMessage } from "../types/messages";

interface ClientState {
  socket: WebSocket;
  subscriptions: Set<Channel>;
  limiter: SocketRateLimiter;
}

const ALL_CHANNELS: Channel[] = ["traffic", "errors", "sales"];

export class WebSocketGateway {
  private wss: WebSocketServer;
  private clients = new Set<ClientState>();

  constructor(server: import("http").Server, private readonly store: EventStore) {
    this.wss = new WebSocketServer({
      server,
      path: env.wsPath,
      verifyClient: ({ req }, done) => {
        const ok = this.authenticate(req);
        done(ok, ok ? 200 : 401, ok ? "OK" : "Unauthorized");
      }
    });

    this.wss.on("connection", (socket) => this.onConnection(socket));
  }

  ingest(event: AnalyticsEvent): void {
    this.store.append(event);

    const payload = JSON.stringify(event);
    this.clients.forEach((client) => {
      if (client.subscriptions.has(event.channel) && client.socket.readyState === WebSocket.OPEN) {
        client.socket.send(payload);
      }
    });
  }

  getStats(): { connectedClients: number } {
    return { connectedClients: this.clients.size };
  }

  close(): void {
    this.wss.close();
    this.clients.forEach((c) => c.socket.close());
    this.clients.clear();
  }

  private onConnection(socket: WebSocket): void {
    const state: ClientState = {
      socket,
      subscriptions: new Set<Channel>(ALL_CHANNELS),
      limiter: new SocketRateLimiter()
    };

    this.clients.add(state);
    this.send(state, { type: "system", message: "Connected. Subscribed to all channels by default." });

    socket.on("message", (raw) => {
      if (!state.limiter.allow()) {
        this.send(state, { type: "error", message: "Rate limit exceeded" });
        return;
      }

      this.handleClientMessage(state, raw.toString());
    });

    socket.on("close", () => {
      this.clients.delete(state);
    });

    socket.on("error", () => {
      this.clients.delete(state);
    });
  }

  private handleClientMessage(client: ClientState, raw: string): void {
    try {
      const message = JSON.parse(raw) as ClientInboundMessage;

      if (message.type === "subscribe") {
        client.subscriptions.add(message.channel);
        this.send(client, { type: "subscribed", channel: message.channel });
        return;
      }

      if (message.type === "unsubscribe") {
        client.subscriptions.delete(message.channel);
        this.send(client, { type: "unsubscribed", channel: message.channel });
        return;
      }

      if (message.type === "ping") {
        this.send(client, { type: "pong" });
      }
    } catch {
      this.send(client, { type: "error", message: "Invalid message format" });
    }
  }

  private send(client: ClientState, message: ServerOutboundMessage): void {
    if (client.socket.readyState === WebSocket.OPEN) {
      client.socket.send(JSON.stringify(message));
    }
  }

  private authenticate(req: IncomingMessage): boolean {
    const url = new URL(req.url || "", "http://localhost");
    const token = url.searchParams.get("token");

    if (token && token === env.authToken) return true;

    const auth = req.headers.authorization;
    if (!auth) return false;

    const [scheme, value] = auth.split(" ");
    return scheme === "Bearer" && value === env.authToken;
  }
}
