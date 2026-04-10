import { AnalyticsEvent, Channel, SnapshotResponse } from "../types/messages";

const channels: Channel[] = ["traffic", "errors", "sales"];

export class EventStore {
  private readonly store: Record<Channel, AnalyticsEvent[]> = {
    traffic: [],
    errors: [],
    sales: []
  };

  constructor(private readonly limit: number) {}

  append(event: AnalyticsEvent): void {
    const bucket = this.store[event.channel];
    bucket.push(event);
    if (bucket.length > this.limit) {
      bucket.splice(0, bucket.length - this.limit);
    }
  }

  snapshot(limitPerChannel = 50): SnapshotResponse {
    const data: SnapshotResponse["channels"] = {
      traffic: this.store.traffic.slice(-limitPerChannel),
      errors: this.store.errors.slice(-limitPerChannel),
      sales: this.store.sales.slice(-limitPerChannel)
    };

    const totalEvents = channels.reduce((acc, channel) => acc + this.store[channel].length, 0);

    return { channels: data, totalEvents };
  }
}
