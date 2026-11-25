import { describe, it, expect } from "vitest";
import {
  buildDayWorkingIntervals,
  type LayeringException,
  type LayeringRule,
} from "@/modules/clinic/services/dayLayering";
import { MINUTES_PER_DAY } from "@/modules/clinic/constants";

// Characterization tests for day layering (CONTRIBUTING.md §16). These pin the
// behaviour as it stood when the logic was lifted out of `availabilityService`;
// they describe what the code DOES, not necessarily what it should do.
//
// Fixtures: 2026-01-15 is a Thursday (weekday 4). The DST dates match
// slotMath.test.ts — 2026-03-08 (spring forward) and 2026-11-01 (fall back) are
// both Sundays (weekday 0) in America/Toronto.

/** Minutes from local midnight, for readable fixtures: at(9, 30) === 570. */
function at(hour: number, minute = 0): number {
  return hour * 60 + minute;
}

const THURSDAY = { year: 2026, month: 1, day: 15 };

function rule(overrides: Partial<LayeringRule> = {}): LayeringRule {
  return {
    weekday: 4,
    startMinute: at(9),
    endMinute: at(17),
    effectiveFrom: null,
    effectiveUntil: null,
    ...overrides,
  };
}

function exception(overrides: Partial<LayeringException> = {}): LayeringException {
  return {
    date: new Date("2026-01-15T00:00:00Z"),
    kind: "block",
    startMinute: null,
    endMinute: null,
    ...overrides,
  };
}

describe("buildDayWorkingIntervals — weekly rules", () => {
  it("uses a rule on its own weekday", () => {
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions: [], date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(17) },
    ]);
  });

  it("ignores a rule for a different weekday", () => {
    expect(
      buildDayWorkingIntervals({ rules: [rule({ weekday: 5 })], exceptions: [], date: THURSDAY })
    ).toEqual([]);
  });

  it("keeps two separate intervals on the same day, sorted", () => {
    const rules = [
      rule({ startMinute: at(14), endMinute: at(18) }),
      rule({ startMinute: at(9), endMinute: at(12) }),
    ];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(12) },
      { startMinute: at(14), endMinute: at(18) },
    ]);
  });

  it("merges overlapping and touching intervals", () => {
    const rules = [
      rule({ startMinute: at(9), endMinute: at(12) }),
      rule({ startMinute: at(12), endMinute: at(14) }),
      rule({ startMinute: at(13), endMinute: at(16) }),
    ];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(16) },
    ]);
  });
});

describe("buildDayWorkingIntervals — effective window", () => {
  const midnight = new Date("2026-01-15T00:00:00Z");

  it("includes a rule whose effectiveFrom is exactly UTC midnight of the date", () => {
    const rules = [rule({ effectiveFrom: midnight })];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toHaveLength(1);
  });

  it("includes a rule whose effectiveUntil is exactly UTC midnight of the date", () => {
    const rules = [rule({ effectiveUntil: midnight })];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toHaveLength(1);
  });

  it("excludes a rule starting one millisecond after UTC midnight of the date", () => {
    const rules = [rule({ effectiveFrom: new Date(midnight.getTime() + 1) })];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toEqual([]);
  });

  it("excludes a rule that ended one millisecond before UTC midnight of the date", () => {
    const rules = [rule({ effectiveUntil: new Date(midnight.getTime() - 1) })];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toEqual([]);
  });

  it("compares against UTC midnight, so a same-day effectiveFrom later that day excludes it", () => {
    // Characterizes current behaviour: a rule starting at noon UTC on the 15th
    // does not apply on the 15th itself.
    const rules = [rule({ effectiveFrom: new Date("2026-01-15T12:00:00Z") })];
    expect(buildDayWorkingIntervals({ rules, exceptions: [], date: THURSDAY })).toEqual([]);
  });
});

describe("buildDayWorkingIntervals — exceptions", () => {
  it("adds an extra shift on top of the weekly rules", () => {
    const exceptions = [exception({ kind: "extra", startMinute: at(18), endMinute: at(20) })];
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(17) },
      { startMinute: at(18), endMinute: at(20) },
    ]);
  });

  it("adds an extra shift on a day with no weekly rule", () => {
    const exceptions = [exception({ kind: "extra", startMinute: at(10), endMinute: at(12) })];
    expect(buildDayWorkingIntervals({ rules: [], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(10), endMinute: at(12) },
    ]);
  });

  it("a whole-day block removes everything, including an extra on the same date", () => {
    const exceptions = [
      exception({ kind: "extra", startMinute: at(18), endMinute: at(20) }),
      exception({ kind: "block" }),
    ];
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions, date: THURSDAY })).toEqual([]);
  });

  it("a partial block splits the working window", () => {
    const exceptions = [exception({ kind: "block", startMinute: at(12), endMinute: at(13) })];
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(12) },
      { startMinute: at(13), endMinute: at(17) },
    ]);
  });

  it("a partial block also subtracts from an extra", () => {
    const exceptions = [
      exception({ kind: "extra", startMinute: at(17), endMinute: at(20) }),
      exception({ kind: "block", startMinute: at(16), endMinute: at(18) }),
    ];
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(16) },
      { startMinute: at(18), endMinute: at(20) },
    ]);
  });

  it("ignores half-filled exceptions of either kind", () => {
    const exceptions = [
      exception({ kind: "block", startMinute: at(10), endMinute: null }),
      exception({ kind: "block", startMinute: null, endMinute: at(15) }),
      exception({ kind: "extra", startMinute: at(18), endMinute: null }),
      exception({ kind: "extra", startMinute: null, endMinute: null }),
    ];
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(17) },
    ]);
  });

  it("ignores exceptions dated on another day", () => {
    const exceptions = [exception({ date: new Date("2026-01-16T00:00:00Z") })];
    expect(buildDayWorkingIntervals({ rules: [rule()], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(9), endMinute: at(17) },
    ]);
  });

  it("clamps an extra running past midnight to the end of the day", () => {
    const exceptions = [
      exception({ kind: "extra", startMinute: at(22), endMinute: MINUTES_PER_DAY + 60 }),
    ];
    expect(buildDayWorkingIntervals({ rules: [], exceptions, date: THURSDAY })).toEqual([
      { startMinute: at(22), endMinute: MINUTES_PER_DAY },
    ]);
  });
});

describe("buildDayWorkingIntervals — DST days (America/Toronto)", () => {
  // Layering works in wall-clock minutes and knows nothing about the zone, so
  // DST days produce the same minute ranges as any other day; the skipped and
  // repeated hours are dealt with later, in `localMinutesToUtc`.
  const sundayRule = rule({ weekday: 0, startMinute: at(1), endMinute: at(4) });

  it("spring forward (2026-03-08) keeps the full wall-clock range", () => {
    const date = { year: 2026, month: 3, day: 8 };
    expect(buildDayWorkingIntervals({ rules: [sundayRule], exceptions: [], date })).toEqual([
      { startMinute: at(1), endMinute: at(4) },
    ]);
  });

  it("fall back (2026-11-01) keeps the full wall-clock range", () => {
    const date = { year: 2026, month: 11, day: 1 };
    expect(buildDayWorkingIntervals({ rules: [sundayRule], exceptions: [], date })).toEqual([
      { startMinute: at(1), endMinute: at(4) },
    ]);
  });

  it("applies exceptions on a DST day like any other", () => {
    const date = { year: 2026, month: 3, day: 8 };
    const exceptions = [
      exception({
        date: new Date("2026-03-08T00:00:00Z"),
        kind: "block",
        startMinute: at(2),
        endMinute: at(3),
      }),
    ];
    expect(buildDayWorkingIntervals({ rules: [sundayRule], exceptions, date })).toEqual([
      { startMinute: at(1), endMinute: at(2) },
      { startMinute: at(3), endMinute: at(4) },
    ]);
  });
});
