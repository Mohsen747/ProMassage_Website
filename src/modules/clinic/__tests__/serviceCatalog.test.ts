import { describe, it, expect } from "vitest";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";
import { SERVICE_SLUGS, serviceBookingMeta, type ServiceSlug } from "@/data/serviceBase";
import englishServices from "@/messages/en/servicesData";
import { DEFAULT_CURRENCY } from "@/modules/clinic/constants";
import { InvalidStateError } from "@/modules/clinic/constants/errors";

// Tests the REAL `getServiceSnapshot` — no mocks anywhere in this file. It is
// mocked in appointmentService.test.ts (so a live catalog re-read would be
// visible there), which left the parsing itself uncovered; this file closes that.
//
// Signature checked rather than assumed: `getServiceSnapshot(slug: ServiceSlug)`
// takes ONLY the slug. Currency is not a parameter — it comes from
// DEFAULT_CURRENCY, because the catalog is CAD-only.
//
// This file is the drift alarm between three sources that must agree:
//   src/data/serviceBase.ts   — price + durationKey (source of truth, CLAUDE.md)
//   src/messages/en/servicesData.ts — the English title snapshotted onto the row
//   the parsers in serviceCatalog.ts

/** Every slug with the cents/minutes it must produce. Named so a failure points at the entry. */
const EXPECTED: Array<{ slug: ServiceSlug; priceCents: number; durationMinutes: number }> = [
  { slug: "swedish-relaxation", priceCents: 11_000, durationMinutes: 60 },
  { slug: "hot-stone-therapy", priceCents: 12_500, durationMinutes: 60 },
  { slug: "foot-reflexology", priceCents: 6_500, durationMinutes: 30 },
  { slug: "chair-massage", priceCents: 5_500, durationMinutes: 30 },
  { slug: "wood-therapy-full-body", priceCents: 12_000, durationMinutes: 60 },
  { slug: "wood-therapy-half-body", priceCents: 6_000, durationMinutes: 30 },
  { slug: "professional-facial-massage", priceCents: 6_000, durationMinutes: 30 },
  { slug: "deep-tissue", priceCents: 11_500, durationMinutes: 60 },
  { slug: "sport-massage", priceCents: 6_000, durationMinutes: 30 },
  { slug: "ninety-minute-massage", priceCents: 15_000, durationMinutes: 90 },
];

describe("getServiceSnapshot — per-slug values", () => {
  it.each(EXPECTED)(
    "$slug -> $priceCents cents / $durationMinutes min",
    ({ slug, priceCents, durationMinutes }) => {
      const snapshot = getServiceSnapshot(slug);
      expect(snapshot.priceCents).toBe(priceCents);
      expect(snapshot.durationMinutes).toBe(durationMinutes);
    }
  );

  it('converts the display price "$110.00" to 11000 integer cents', () => {
    // The headline conversion, spelled out: display-shaped -> booking-shaped.
    expect(serviceBookingMeta["swedish-relaxation"].price).toBe("$110.00");
    expect(getServiceSnapshot("swedish-relaxation").priceCents).toBe(11_000);
  });

  it('converts the duration key "90min" to 90 minutes', () => {
    expect(serviceBookingMeta["ninety-minute-massage"].durationKey).toBe("90min");
    expect(getServiceSnapshot("ninety-minute-massage").durationMinutes).toBe(90);
  });

  it("covers every slug in SERVICE_SLUGS — no entry is missing an expectation", () => {
    // Guards the table above: adding a service to serviceBase.ts without adding
    // it here would otherwise silently go untested.
    expect(EXPECTED.map((entry) => entry.slug).sort()).toEqual([...SERVICE_SLUGS].sort());
  });
});

describe("getServiceSnapshot — invariants across the whole catalog", () => {
  it.each([...SERVICE_SLUGS])("%s resolves without throwing", (slug) => {
    // The real drift guard: a slug present in serviceBase.ts but missing English
    // copy throws InvalidStateError from `englishTitleFor`. That path is only
    // reachable through genuine drift between the two files, which is exactly
    // what this asserts does not exist.
    expect(() => getServiceSnapshot(slug)).not.toThrow();
  });

  it.each([...SERVICE_SLUGS])("%s produces integer cents, never a float", (slug) => {
    const { priceCents } = getServiceSnapshot(slug);
    expect(Number.isInteger(priceCents)).toBe(true);
    expect(priceCents).toBeGreaterThan(0);
  });

  it.each([...SERVICE_SLUGS])("%s produces a positive whole-minute duration", (slug) => {
    const { durationMinutes } = getServiceSnapshot(slug);
    expect(Number.isInteger(durationMinutes)).toBe(true);
    expect(durationMinutes).toBeGreaterThan(0);
  });

  it.each([...SERVICE_SLUGS])("%s defaults to CAD", (slug) => {
    expect(getServiceSnapshot(slug).currency).toBe(DEFAULT_CURRENCY);
    expect(getServiceSnapshot(slug).currency).toBe("CAD");
  });

  it.each([...SERVICE_SLUGS])("%s echoes the slug back on the snapshot", (slug) => {
    expect(getServiceSnapshot(slug).serviceSlug).toBe(slug);
  });

  it.each([...SERVICE_SLUGS])("%s takes its English name from the en message bundle", (slug) => {
    // English on purpose: an internal record, not display copy. A French booking
    // and an English booking must record the same treatment name.
    expect(getServiceSnapshot(slug).serviceNameEn).toBe(englishServices[slug].title);
    expect(getServiceSnapshot(slug).serviceNameEn.length).toBeGreaterThan(0);
  });
});

describe("getServiceSnapshot — unknown slug", () => {
  it("throws InvalidStateError at RUNTIME, not just at compile time", () => {
    // TypeScript rejects this call, but `serviceSlug` arrives from a form and
    // there is no Service table to enforce it, so the runtime guard matters.
    // The cast is what a validator bypass or a stale DB row would look like.
    expect(() => getServiceSnapshot("massage-that-does-not-exist" as ServiceSlug)).toThrow(
      InvalidStateError
    );
    expect(() => getServiceSnapshot("massage-that-does-not-exist" as ServiceSlug)).toThrow(
      'Unknown service slug "massage-that-does-not-exist"'
    );
  });

  it("throws for an empty slug rather than returning a zero-price snapshot", () => {
    expect(() => getServiceSnapshot("" as ServiceSlug)).toThrow(InvalidStateError);
  });
});

// ── Deliberately NOT tested: malformed price / duration strings ──────────────
//
// `parsePriceToCents` and `parseDurationToMinutes` are private, and their
// InvalidStateError branches are UNREACHABLE through the public API: the only
// input they ever receive is `serviceBookingMeta`, a typed
// `Record<ServiceSlug, { price: string; durationKey: string }>` const in
// src/data/serviceBase.ts. There is no runtime path that feeds them anything
// else, so a test would have to reach into module internals to execute code
// that cannot execute in production.
//
// Worth recording for whoever changes that: `parsePriceToCents` only throws
// when `Number()` yields NaN (e.g. "1.2.3"). A price with no digits at all
// ("free") strips to "" and `Number("")` is 0 — that returns a 0-cent snapshot
// rather than throwing. Harmless while the catalog stays a typed const; it
// would become a real gap the day prices come from the database instead.
