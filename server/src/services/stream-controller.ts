import { DataGenerator } from "./data-generator";
import { EventPubSub } from "./pubsub";

export class StreamController {
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly generator: DataGenerator,
    private readonly pubsub: EventPubSub,
    private readonly intervalMs: number
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;

    this.timer = setInterval(async () => {
      const event = this.generator.next();
      await this.pubsub.publish(event);
    }, this.intervalMs);
  }

  stop(): void {
    if (!this.running) return;
    if (this.timer) clearInterval(this.timer);
    this.running = false;
  }

  isRunning(): boolean {
    return this.running;
  }
}
