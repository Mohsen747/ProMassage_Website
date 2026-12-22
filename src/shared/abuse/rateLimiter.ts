// In-memory sliding-window rate limiter.
//
// LIMITATION: the counters live in this server process only. On serverless
// hosting (Vercel) every instance has its own memory and instances are recycled,
// so these limits are per-instance and best-effort — a determined sender spread
// across instances gets more attempts. docs/abuse-protection.md says what to use
// in production for a limit shared across instances.

/** Hard cap on tracked keys, so a flood of unique keys cannot grow memory without bound. */
const MAX_TRACKED_KEYS = 10_000;

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly now: () => number = Date.now) {}

  /**
   * Record an attempt for `key` and say whether it is within `limit` attempts
   * per `windowMs`. A refused attempt is not recorded, so waiting it out works.
   */
  consume(key: string, limit: number, windowMs: number): boolean {
    const now = this.now();
    const recent = (this.hits.get(key) ?? []).filter((at) => now - at < windowMs);
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.delete(key);
    this.hits.set(key, recent);
    this.evictOverflow();
    return true;
  }

  /** Attempts still counted for `key` (tests and diagnostics). */
  count(key: string, windowMs: number): number {
    const now = this.now();
    return (this.hits.get(key) ?? []).filter((at) => now - at < windowMs).length;
  }

  reset(): void {
    this.hits.clear();
  }

  // Map iteration order is insertion order and `consume` re-inserts on use, so
  // the first keys are the least recently used.
  private evictOverflow(): void {
    while (this.hits.size > MAX_TRACKED_KEYS) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) return;
      this.hits.delete(oldest);
    }
  }
}
