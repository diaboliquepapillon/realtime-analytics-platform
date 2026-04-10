export type Channel = "traffic" | "errors" | "sales";

export interface AnalyticsEvent {
  type: "update";
  channel: Channel;
  timestamp: string;
  value: number;
  nodeId: string;
}

export interface SnapshotResponse {
  channels: Record<Channel, AnalyticsEvent[]>;
  totalEvents: number;
}

export type ClientInboundMessage =
  | { type: "subscribe"; channel: Channel }
  | { type: "unsubscribe"; channel: Channel }
  | { type: "ping" };

export type ServerOutboundMessage =
  | AnalyticsEvent
  | { type: "subscribed"; channel: Channel }
  | { type: "unsubscribed"; channel: Channel }
  | { type: "error"; message: string }
  | { type: "pong" }
  | { type: "system"; message: string };
