import { describe, it, expect } from "vitest";
import { SlidingWindowRateLimiter } from "@/shared/abuse/rateLimiter";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";
import {
  checkFormFields,
  checkRateLimits,
  emailKey,
  splitGuardFields,
} from "@/shared/abuse/submissionGuard";

const contact = SUBMISSION_POLICIES.contact;

describe("splitGuardFields", () => {
  it("removes the guard fields and keeps everything else", () => {
    const split = splitGuardFields({ name: "Ada", hp_website: "", formElapsedMs: 5000 });
    expect(split).toEqual({ data: { name: "Ada" }, honeypot: "", elapsedMs: 5000 });
  });

  it("passes non-object input through untouched", () => {
    expect(splitGuardFields("abc").data).toBe("abc");
  });
});

describe("checkFormFields", () => {
  const ok = { data: {}, honeypot: "", elapsedMs: 5000 };

  it("accepts a normal human submission", () => {
    expect(checkFormFields(ok, contact)).toBeNull();
  });

  it("refuses a filled honeypot", () => {
    expect(checkFormFields({ ...ok, honeypot: "http://spam.example" }, contact)).toBe("honeypot");
  });

  it("refuses a submission faster than the minimum fill time", () => {
    expect(checkFormFields({ ...ok, elapsedMs: 400 }, contact)).toBe("tooFast");
  });

  it("refuses a submission with the guard fields missing (direct POST)", () => {
    expect(checkFormFields({ data: {}, honeypot: undefined, elapsedMs: undefined }, contact)).toBe(
      "missingGuard"
    );
  });

  it("skips the field checks for one-click forms", () => {
    const split = { data: {}, honeypot: undefined, elapsedMs: undefined };
    expect(checkFormFields(split, SUBMISSION_POLICIES.cancellation)).toBeNull();
  });
});

describe("checkRateLimits", () => {
  it("limits per IP across different emails", () => {
    const limiter = new SlidingWindowRateLimiter(() => 0);
    const results = Array.from({ length: 6 }, (_, i) =>
      checkRateLimits(limiter, contact, "203.0.113.7", `person${i}@example.test`)
    );
    expect(results.slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(results[5]).toBe("ipLimit");
  });

  it("limits per email across different IPs, case-insensitively", () => {
    const limiter = new SlidingWindowRateLimiter(() => 0);
    const emails = ["Ada@Example.test", "ada@example.test", " ada@example.test ", "ADA@example.test"];
    const results = emails.map((email, i) => checkRateLimits(limiter, contact, `198.51.100.${i}`, email));
    expect(results).toEqual([null, null, null, "emailLimit"]);
  });

  it("does not put one shared bucket on requests with no known IP", () => {
    const limiter = new SlidingWindowRateLimiter(() => 0);
    const results = Array.from({ length: 8 }, (_, i) =>
      checkRateLimits(limiter, contact, null, `person${i}@example.test`)
    );
    expect(results.every((reason) => reason === null)).toBe(true);
  });

  it("hashes emails so no address is kept as a key", () => {
    expect(emailKey("Ada@Example.test")).toMatch(/^[0-9a-f]{64}$/);
    expect(emailKey("Ada@Example.test")).toBe(emailKey("ada@example.test"));
  });
});
