const WINDOW_MS = 1000;
const MAX_MESSAGES_PER_WINDOW = 10;

export class SocketRateLimiter {
  private timestamps: number[] = [];

  allow(): boolean {
    const now = Date.now();
    this.timestamps = this.timestamps.filter((ts) => now - ts < WINDOW_MS);

    if (this.timestamps.length >= MAX_MESSAGES_PER_WINDOW) {
      return false;
    }

    this.timestamps.push(now);
    return true;
  }
}
