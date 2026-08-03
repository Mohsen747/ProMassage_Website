import { describe, it, expect } from "vitest";
import {
  addMinutes,
  calendarDateOf,
  generateStartMinutes,
  instantsOverlap,
  isSameCalendarDate,
  localMinutesToUtc,
  localPartsOf,
  normalizeIntervals,
  parseCalendarDate,
  subtractIntervals,
  timeZoneOffsetMinutes,
  toUtcMidnight,
  weekdayOf,
  type MinuteInterval,
} from "@/modules/clinic/services/slotMath";
import { InvalidStateError } from "@/modules/clinic/constants/errors";
import { MINUTES_PER_DAY, SLOT_INTERVAL_MINUTES } from "@/modules/clinic/constants";

// Unit tests for the clinic module's pure slot arithmetic (CONTRIBUTING.md §16).
// Nothing here touches a database, a repository or the system clock — every
// input is passed in, which is why this file needs no mocks at all.
//
// ── Fixtures, stated once so no one has to reverse-engineer them ────────────
// Zone:  America/Toronto  (the `Location.timezone` default in schema.prisma).
//        EST = UTC-05:00 (offset -300), EDT = UTC-04:00 (offset -240).
//
// Spring forward: Sunday 2026-03-08. At 02:00 EST the clock jumps to 03:00 EDT,
//        so local 02:00-02:59 NEVER OCCURS on that date.
//        Verified: 06:30Z reads 01:30 EST, 07:00Z reads 03:00 EDT.
//
// Fall back:      Sunday 2026-11-01. At 02:00 EDT the clock falls to 01:00 EST,
//        so local 01:00-01:59 OCCURS TWICE.
//        Verified: 05:30Z reads 01:30 EDT (first), 06:30Z reads 01:30 EST (second).
//
// Ordinary control dates: 2026-01-15 (EST, no transition) and 2026-07-15 (EDT).

const TZ = "America/Toronto";

/** Minutes from local midnight, for readable fixtures: at(9, 30) === 570. */
function at(hour: number, minute = 0): number {
  return hour * 60 + minute;
}

describe("localPartsOf / calendarDateOf", () => {
  it("reads an instant as wall clock in the given zone", () => {
    // 2026-01-15 17:30Z is 12:30 EST.
    const parts = localPartsOf(new Date("2026-01-15T17:30:00Z"), TZ);
    expect(parts).toMatchObject({ year: 2026, month: 1, day: 15, minuteOfDay: at(12, 30) });
  });

  it("keeps local midnight at minute 0 rather than 1440 (hourCycle h23)", () => {
    // 2026-01-15 05:00Z is exactly 00:00 EST. `hour12: false` would report 24.
    expect(localPartsOf(new Date("2026-01-15T05:00:00Z"), TZ).minuteOfDay).toBe(0);
  });

  it("reports the local calendar date, which can differ from the UTC date", () => {
    // 02:30Z on the 16th is still 21:30 EST on the 15th in Toronto.
    expect(calendarDateOf(new Date("2026-01-16T02:30:00Z"), TZ)).toEqual({
      year: 2026,
      month: 1,
      day: 15,
    });
  });

  it("rejects an unknown timezone as InvalidStateError, not a raw RangeError", () => {
    // `Location.timezone` is free text in the database.
    expect(() => localPartsOf(new Date("2026-01-15T12:00:00Z"), "Mars/Olympus_Mons")).toThrow(
      InvalidStateError
    );
  });
});

describe("timeZoneOffsetMinutes", () => {
  it("is -300 (EST) in January and -240 (EDT) in July", () => {
    expect(timeZoneOffsetMinutes(new Date("2026-01-15T12:00:00Z"), TZ)).toBe(-300);
    expect(timeZoneOffsetMinutes(new Date("2026-07-15T12:00:00Z"), TZ)).toBe(-240);
  });

  it("is 0 for UTC", () => {
    expect(timeZoneOffsetMinutes(new Date("2026-01-15T12:00:00Z"), "UTC")).toBe(0);
  });
});

describe("localMinutesToUtc — ordinary days", () => {
  it("converts a winter (EST) wall clock to the instant it names", () => {
    // 2026-01-15 09:00 EST === 14:00Z.
    const result = localMinutesToUtc({ year: 2026, month: 1, day: 15 }, at(9), TZ);
    expect(result?.toISOString()).toBe("2026-01-15T14:00:00.000Z");
  });

  it("converts a summer (EDT) wall clock to the instant it names", () => {
    // 2026-07-15 09:00 EDT === 13:00Z.
    const result = localMinutesToUtc({ year: 2026, month: 7, day: 15 }, at(9), TZ);
    expect(result?.toISOString()).toBe("2026-07-15T13:00:00.000Z");
  });

  it("round-trips: converting back reproduces the wall clock asked for", () => {
    const instant = localMinutesToUtc({ year: 2026, month: 7, day: 15 }, at(14, 45), TZ);
    expect(localPartsOf(instant as Date, TZ)).toMatchObject({
      year: 2026,
      month: 7,
      day: 15,
      minuteOfDay: at(14, 45),
    });
  });
});

describe("localMinutesToUtc — DST spring forward (America/Toronto, 2026-03-08)", () => {
  const springForward = { year: 2026, month: 3, day: 8 };

  it("drops 02:30, which does not exist on that date, instead of shifting it", () => {
    // The whole point: a slot at a skipped wall clock must vanish from the
    // picker, NOT silently become 03:30 — an hour no client agreed to.
    expect(localMinutesToUtc(springForward, at(2, 30), TZ)).toBeNull();
  });

  it("drops EVERY minute of the skipped 02:00-02:59 hour", () => {
    const skipped: number[] = [];
    for (let minute = at(2); minute < at(3); minute += 1) {
      if (localMinutesToUtc(springForward, minute, TZ) === null) skipped.push(minute);
    }
    expect(skipped).toHaveLength(60);
  });

  it("keeps 01:30 (still EST) and 03:00 (already EDT) either side of the gap", () => {
    expect(localMinutesToUtc(springForward, at(1, 30), TZ)?.toISOString()).toBe(
      "2026-03-08T06:30:00.000Z"
    );
    expect(localMinutesToUtc(springForward, at(3), TZ)?.toISOString()).toBe(
      "2026-03-08T07:00:00.000Z"
    );
  });

  it("drops the 02:00 and 02:15 grid slots but keeps 01:45 and 03:00", () => {
    // Exactly what slot generation on a 15-minute grid would hand this function.
    const grid = [at(1, 45), at(2), at(2, 15), at(2, 30), at(2, 45), at(3)];
    const survivors = grid.filter((m) => localMinutesToUtc(springForward, m, TZ) !== null);
    expect(survivors).toEqual([at(1, 45), at(3)]);
  });
});

describe("localMinutesToUtc — DST fall back (America/Toronto, 2026-11-01)", () => {
  const fallBack = { year: 2026, month: 11, day: 1 };

  it("resolves the twice-occurring 01:30 to the FIRST occurrence (EDT, 05:30Z)", () => {
    // Settled policy, not an accident: the earlier of the two identical-looking
    // slots is the one offered. The second occurrence is 06:30Z (EST).
    const result = localMinutesToUtc(fallBack, at(1, 30), TZ);
    expect(result?.toISOString()).toBe("2026-11-01T05:30:00.000Z");
    expect(result?.toISOString()).not.toBe("2026-11-01T06:30:00.000Z");
  });

  it("picks the pre-transition offset (-240 EDT) for the ambiguous hour", () => {
    const result = localMinutesToUtc(fallBack, at(1, 30), TZ) as Date;
    expect(timeZoneOffsetMinutes(result, TZ)).toBe(-240);
  });

  it("resolves every minute of the repeated hour to the first occurrence", () => {
    for (const minute of [at(1), at(1, 15), at(1, 45), at(1, 59)]) {
      const result = localMinutesToUtc(fallBack, minute, TZ) as Date;
      expect(timeZoneOffsetMinutes(result, TZ)).toBe(-240);
    }
  });

  it("keeps unambiguous times either side of the transition", () => {
    // 00:30 EDT === 04:30Z; 02:00 EST === 07:00Z.
    expect(localMinutesToUtc(fallBack, at(0, 30), TZ)?.toISOString()).toBe(
      "2026-11-01T04:30:00.000Z"
    );
    expect(localMinutesToUtc(fallBack, at(2), TZ)?.toISOString()).toBe(
      "2026-11-01T07:00:00.000Z"
    );
  });

  it("returns no duplicate instants across a full 15-minute grid for the day", () => {
    // A fall-back day must not offer the same UTC instant twice.
    const instants: string[] = [];
    for (let m = 0; m + 60 <= MINUTES_PER_DAY; m += SLOT_INTERVAL_MINUTES) {
      const result = localMinutesToUtc(fallBack, m, TZ);
      if (result) instants.push(result.toISOString());
    }
    expect(new Set(instants).size).toBe(instants.length);
  });
});

describe("localMinutesToUtc — boundary", () => {
  it("returns null for minute 1440, which names midnight on the NEXT date", () => {
    // Documents a boundary rather than asserting a policy: `minuteOfDaySchema`
    // permits 1440 as an end-of-day value, but only slot STARTS are converted
    // here, and `generateStartMinutes` can never emit 1440 (a start must leave
    // room for a full duration). No caller reaches this today.
    expect(localMinutesToUtc({ year: 2026, month: 1, day: 15 }, MINUTES_PER_DAY, TZ)).toBeNull();
  });
});

describe("weekdayOf / toUtcMidnight / isSameCalendarDate / parseCalendarDate", () => {
  it("numbers weekdays 0=Sunday..6=Saturday to match AvailabilityRule.weekday", () => {
    expect(weekdayOf({ year: 2026, month: 3, day: 8 })).toBe(0); // Sunday
    expect(weekdayOf({ year: 2026, month: 1, day: 15 })).toBe(4); // Thursday
  });

  it("gives UTC midnight, the shape Prisma reads a @db.Date back as", () => {
    expect(toUtcMidnight({ year: 2026, month: 3, day: 8 }).toISOString()).toBe(
      "2026-03-08T00:00:00.000Z"
    );
  });

  it("matches a @db.Date column against a calendar date", () => {
    const column = new Date("2026-03-08T00:00:00.000Z");
    expect(isSameCalendarDate(column, { year: 2026, month: 3, day: 8 })).toBe(true);
    expect(isSameCalendarDate(column, { year: 2026, month: 3, day: 9 })).toBe(false);
    expect(isSameCalendarDate(column, { year: 2025, month: 3, day: 8 })).toBe(false);
  });

  it("parses YYYY-MM-DD into 1-based month", () => {
    expect(parseCalendarDate("2026-03-08")).toEqual({ year: 2026, month: 3, day: 8 });
  });
});

describe("normalizeIntervals", () => {
  it("sorts out-of-order intervals", () => {
    expect(
      normalizeIntervals([
        { startMinute: at(13), endMinute: at(17) },
        { startMinute: at(9), endMinute: at(12) },
      ])
    ).toEqual([
      { startMinute: at(9), endMinute: at(12) },
      { startMinute: at(13), endMinute: at(17) },
    ]);
  });

  it("merges overlapping and exactly-touching intervals", () => {
    expect(
      normalizeIntervals([
        { startMinute: at(9), endMinute: at(12) },
        { startMinute: at(11), endMinute: at(14) }, // overlaps
        { startMinute: at(14), endMinute: at(16) }, // touches at 14:00
      ])
    ).toEqual([{ startMinute: at(9), endMinute: at(16) }]);
  });

  it("drops empty and inverted intervals", () => {
    expect(
      normalizeIntervals([
        { startMinute: at(9), endMinute: at(9) }, // empty
        { startMinute: at(15), endMinute: at(13) }, // inverted
      ])
    ).toEqual([]);
  });

  it("clamps to the day and keeps a fully-swallowed interval merged", () => {
    expect(
      normalizeIntervals([
        { startMinute: -120, endMinute: MINUTES_PER_DAY + 120 },
        { startMinute: at(10), endMinute: at(11) },
      ])
    ).toEqual([{ startMinute: 0, endMinute: MINUTES_PER_DAY }]);
  });

  it("does not mutate its input", () => {
    const input: MinuteInterval[] = [
      { startMinute: at(11), endMinute: at(14) },
      { startMinute: at(9), endMinute: at(12) },
    ];
    const snapshot = structuredClone(input);
    normalizeIntervals(input);
    expect(input).toEqual(snapshot);
  });
});

describe("subtractIntervals", () => {
  it("splits a working window when a block lands in the middle (the lunch case)", () => {
    // 09:00-17:00 minus 12:00-13:00 must become two windows, not one filtered away.
    expect(
      subtractIntervals(
        [{ startMinute: at(9), endMinute: at(17) }],
        [{ startMinute: at(12), endMinute: at(13) }]
      )
    ).toEqual([
      { startMinute: at(9), endMinute: at(12) },
      { startMinute: at(13), endMinute: at(17) },
    ]);
  });

  it("trims from the front and the back", () => {
    expect(
      subtractIntervals(
        [{ startMinute: at(9), endMinute: at(17) }],
        [
          { startMinute: at(8), endMinute: at(10) },
          { startMinute: at(16), endMinute: at(18) },
        ]
      )
    ).toEqual([{ startMinute: at(10), endMinute: at(16) }]);
  });

  it("removes a window entirely when the block covers it (whole day off)", () => {
    expect(
      subtractIntervals(
        [{ startMinute: at(9), endMinute: at(17) }],
        [{ startMinute: 0, endMinute: MINUTES_PER_DAY }]
      )
    ).toEqual([]);
  });

  it("leaves a window untouched when the block only touches its edge", () => {
    // Half-open intervals: a block ending exactly at 09:00 does not eat into it.
    expect(
      subtractIntervals(
        [{ startMinute: at(9), endMinute: at(17) }],
        [{ startMinute: at(8), endMinute: at(9) }]
      )
    ).toEqual([{ startMinute: at(9), endMinute: at(17) }]);
  });

  it("applies several blocks across several windows", () => {
    expect(
      subtractIntervals(
        [
          { startMinute: at(9), endMinute: at(12) },
          { startMinute: at(13), endMinute: at(17) },
        ],
        [
          { startMinute: at(10), endMinute: at(10, 30) },
          { startMinute: at(15), endMinute: at(16) },
        ]
      )
    ).toEqual([
      { startMinute: at(9), endMinute: at(10) },
      { startMinute: at(10, 30), endMinute: at(12) },
      { startMinute: at(13), endMinute: at(15) },
      { startMinute: at(16), endMinute: at(17) },
    ]);
  });

  it("returns the base unchanged when there are no blocks", () => {
    expect(subtractIntervals([{ startMinute: at(9), endMinute: at(17) }], [])).toEqual([
      { startMinute: at(9), endMinute: at(17) },
    ]);
  });
});

describe("generateStartMinutes", () => {
  it("anchors the grid to local midnight, not to the window start", () => {
    // A shift starting at 09:10 still offers 09:15 / 09:30 / … — never 09:10.
    const starts = generateStartMinutes(
      { startMinute: at(9, 10), endMinute: at(12) },
      60,
      SLOT_INTERVAL_MINUTES
    );
    expect(starts[0]).toBe(at(9, 15));
    expect(starts.every((m) => m % SLOT_INTERVAL_MINUTES === 0)).toBe(true);
  });

  it("never emits a trailing slot that would overrun the window", () => {
    // 09:00-09:50 with a 30-minute treatment: 09:00 and 09:15 fit, 09:30 does not
    // (it would end at 10:00, past the 09:50 close).
    expect(
      generateStartMinutes({ startMinute: at(9), endMinute: at(9, 50) }, 30, SLOT_INTERVAL_MINUTES)
    ).toEqual([at(9), at(9, 15)]);
  });

  it("handles a window whose length is not a multiple of the grid", () => {
    // 65 minutes long, 60-minute treatment: only 09:00 leaves room.
    expect(
      generateStartMinutes({ startMinute: at(9), endMinute: at(10, 5) }, 60, SLOT_INTERVAL_MINUTES)
    ).toEqual([at(9)]);
  });

  it("includes a start that ends exactly on the window close", () => {
    expect(
      generateStartMinutes({ startMinute: at(9), endMinute: at(10) }, 60, SLOT_INTERVAL_MINUTES)
    ).toEqual([at(9)]);
  });

  it("returns nothing when the treatment is longer than the window", () => {
    expect(
      generateStartMinutes({ startMinute: at(9), endMinute: at(9, 45) }, 90, SLOT_INTERVAL_MINUTES)
    ).toEqual([]);
  });

  it("walks a full shift on the 15-minute grid", () => {
    const starts = generateStartMinutes(
      { startMinute: at(9), endMinute: at(11) },
      60,
      SLOT_INTERVAL_MINUTES
    );
    expect(starts).toEqual([at(9), at(9, 15), at(9, 30), at(9, 45), at(10)]);
  });
});

describe("instantsOverlap", () => {
  const start = (iso: string) => new Date(iso);

  it("treats end-to-start contact as NOT overlapping (half-open)", () => {
    expect(
      instantsOverlap(
        start("2026-01-15T09:00:00Z"),
        start("2026-01-15T10:00:00Z"),
        start("2026-01-15T10:00:00Z"),
        start("2026-01-15T11:00:00Z")
      )
    ).toBe(false);
  });

  it("detects partial and fully-contained overlaps in both directions", () => {
    const a = [start("2026-01-15T10:00:00Z"), start("2026-01-15T11:00:00Z")] as const;
    // b starts inside a
    expect(instantsOverlap(a[0], a[1], start("2026-01-15T10:30:00Z"), start("2026-01-15T11:30:00Z"))).toBe(true);
    // b ends inside a
    expect(instantsOverlap(a[0], a[1], start("2026-01-15T09:30:00Z"), start("2026-01-15T10:30:00Z"))).toBe(true);
    // b entirely inside a
    expect(instantsOverlap(a[0], a[1], start("2026-01-15T10:15:00Z"), start("2026-01-15T10:45:00Z"))).toBe(true);
    // b entirely contains a
    expect(instantsOverlap(a[0], a[1], start("2026-01-15T09:00:00Z"), start("2026-01-15T12:00:00Z"))).toBe(true);
  });
});

describe("addMinutes", () => {
  it("adds and subtracts without mutating the input instant", () => {
    const original = new Date("2026-01-15T10:00:00Z");
    expect(addMinutes(original, 90).toISOString()).toBe("2026-01-15T11:30:00.000Z");
    expect(addMinutes(original, -15).toISOString()).toBe("2026-01-15T09:45:00.000Z");
    expect(original.toISOString()).toBe("2026-01-15T10:00:00.000Z");
  });
});

describe("buffer arithmetic (instantsOverlap + addMinutes, both sides)", () => {
  // The buffer POLICY lives in `availabilityService.conflictsWithPractitioner`,
  // which is out of scope here and private to that module. What is testable at
  // this layer is the arithmetic it is built from, so this helper mirrors that
  // composition exactly: the existing appointment is widened by `bufferMinutes`
  // on BOTH sides, and the candidate slot is compared against the widened range.
  function conflicts(
    slotStartIso: string,
    slotEndIso: string,
    bufferMinutes: number,
    appointment = { startsAt: "2026-01-15T10:00:00Z", endsAt: "2026-01-15T11:00:00Z" }
  ): boolean {
    return instantsOverlap(
      new Date(slotStartIso),
      new Date(slotEndIso),
      addMinutes(new Date(appointment.startsAt), -bufferMinutes),
      addMinutes(new Date(appointment.endsAt), bufferMinutes)
    );
  }

  // Existing appointment 10:00-11:00 with a 15-minute buffer occupies 09:45-11:15.

  it("BEFORE side: a slot ending exactly at the buffer start is allowed", () => {
    expect(conflicts("2026-01-15T09:00:00Z", "2026-01-15T09:45:00Z", 15)).toBe(false);
  });

  it("BEFORE side: a slot ending one minute into the buffer is excluded", () => {
    expect(conflicts("2026-01-15T09:00:00Z", "2026-01-15T09:46:00Z", 15)).toBe(true);
  });

  it("AFTER side: a slot starting exactly at the buffer end is allowed", () => {
    expect(conflicts("2026-01-15T11:15:00Z", "2026-01-15T12:15:00Z", 15)).toBe(false);
  });

  it("AFTER side: a slot starting one minute before the buffer end is excluded", () => {
    expect(conflicts("2026-01-15T11:14:00Z", "2026-01-15T12:14:00Z", 15)).toBe(true);
  });

  it("AFTER side: a slot butting straight onto the appointment is excluded by the buffer", () => {
    // Without a buffer this would be legal; the turnover gap is what forbids it.
    expect(conflicts("2026-01-15T11:00:00Z", "2026-01-15T12:00:00Z", 15)).toBe(true);
    expect(conflicts("2026-01-15T11:00:00Z", "2026-01-15T12:00:00Z", 0)).toBe(false);
  });

  it("BEFORE side: with a zero buffer, touching the appointment start is allowed", () => {
    expect(conflicts("2026-01-15T09:00:00Z", "2026-01-15T10:00:00Z", 0)).toBe(false);
  });

  it("widens symmetrically — the same gap is refused on either side", () => {
    // 30-minute gap either side of the appointment, 45-minute buffer.
    expect(conflicts("2026-01-15T08:30:00Z", "2026-01-15T09:30:00Z", 45)).toBe(true);
    expect(conflicts("2026-01-15T11:30:00Z", "2026-01-15T12:30:00Z", 45)).toBe(true);
  });
});
