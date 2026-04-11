/**
 * In-process stream state. For multi-instance control, Redis pub/sub is the source of truth signal,
 * but each process still needs a local guard to avoid double intervals.
 */
export function createStreamState() {
  let running = false;
  let timer = null;

  return {
    isRunning: () => running,
    startTimer: (fn, ms) => {
      if (timer) return;
      running = true;
      timer = setInterval(fn, ms);
      if (typeof timer.unref === "function") timer.unref();
    },
    stopTimer: () => {
      running = false;
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
