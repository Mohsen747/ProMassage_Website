import { describe, it, expect } from "vitest";
import { SlidingWindowRateLimiter } from "@/shared/abuse/rateLimiter";

const HOUR = 60 * 60 * 1000;

function limiterAt(start: number) {
  let now = start;
  const limiter = new SlidingWindowRateLimiter(() => now);
  return { limiter, advance: (ms: number) => (now += ms) };
}

describe("SlidingWindowRateLimiter", () => {
  it("allows up to the limit, then refuses", () => {
    const { limiter } = limiterAt(0);
    expect([1, 2, 3].map(() => limiter.consume("k", 3, HOUR))).toEqual([true, true, true]);
    expect(limiter.consume("k", 3, HOUR)).toBe(false);
  });

  it("does not count refused attempts, and frees slots as the window slides", () => {
    const { limiter, advance } = limiterAt(0);
    limiter.consume("k", 2, HOUR);
    advance(30 * 60 * 1000);
    limiter.consume("k", 2, HOUR);
    expect(limiter.consume("k", 2, HOUR)).toBe(false);
    expect(limiter.count("k", HOUR)).toBe(2);
    advance(30 * 60 * 1000); // the first attempt is now exactly one hour old
    expect(limiter.consume("k", 2, HOUR)).toBe(true);
  });

  it("keeps keys independent", () => {
    const { limiter } = limiterAt(0);
    expect(limiter.consume("a", 1, HOUR)).toBe(true);
    expect(limiter.consume("b", 1, HOUR)).toBe(true);
    expect(limiter.consume("a", 1, HOUR)).toBe(false);
  });
});
