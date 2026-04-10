import { AnalyticsEvent, Channel } from "../types/messages";

const channels: Channel[] = ["traffic", "errors", "sales"];

export class DataGenerator {
  constructor(private readonly nodeId: string) {}

  next(): AnalyticsEvent {
    const channel = channels[Math.floor(Math.random() * channels.length)];
    const value = this.sample(channel);

    return {
      type: "update",
      channel,
      timestamp: new Date().toISOString(),
      value,
      nodeId: this.nodeId
    };
  }

  private sample(channel: Channel): number {
    if (channel === "traffic") return Math.floor(1000 + Math.random() * 9000);
    if (channel === "errors") return Math.floor(Math.random() * 100);
    return Number((500 + Math.random() * 1500).toFixed(2));
  }
}
