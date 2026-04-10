import Redis from "ioredis";
import { env } from "../config/env";
import { AnalyticsEvent } from "../types/messages";

const REDIS_CHANNEL = "analytics.updates";

export type EventHandler = (event: AnalyticsEvent) => void;

export class EventPubSub {
  private pub?: Redis;
  private sub?: Redis;
  private fallbackHandlers = new Set<EventHandler>();
  private redisHandlers = new Set<EventHandler>();
  private usingRedis = false;

  async init(): Promise<void> {
    if (!env.useRedis) return;

    try {
      this.pub = new Redis(env.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
      this.sub = new Redis(env.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
      this.pub.on("error", () => undefined);
      this.sub.on("error", () => undefined);

      await this.pub.connect();
      await this.sub.connect();

      await this.sub.subscribe(REDIS_CHANNEL);
      this.sub.on("message", (_, payload) => {
        const event = JSON.parse(payload) as AnalyticsEvent;
        this.redisHandlers.forEach((handler) => handler(event));
      });

      this.usingRedis = true;
      // eslint-disable-next-line no-console
      console.log("[pubsub] connected to redis");
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn("[pubsub] redis unavailable, using in-process pubsub", error);
      this.usingRedis = false;
    }
  }

  onEvent(handler: EventHandler): void {
    if (this.usingRedis) {
      this.redisHandlers.add(handler);
      return;
    }
    this.fallbackHandlers.add(handler);
  }

  async publish(event: AnalyticsEvent): Promise<void> {
    if (this.usingRedis && this.pub) {
      await this.pub.publish(REDIS_CHANNEL, JSON.stringify(event));
      return;
    }

    this.fallbackHandlers.forEach((handler) => handler(event));
  }

  async shutdown(): Promise<void> {
    await this.pub?.quit();
    await this.sub?.quit();
  }
}
