import { InvalidStateError } from "@/modules/clinic/constants/errors";
import { MINUTES_PER_DAY } from "@/modules/clinic/constants";

// Pure slot arithmetic: local-date ↔ UTC conversion and interval algebra. No
// database, no repositories, no clock — every input is passed in, so this file
// is directly unit-testable and `availabilityService` stays about policy
// (CONTRIBUTING.md §4). Split out from that service on purpose: the timezone
// rules below are the part most likely to need to be argued with in a test.

/** A date on the clinic's own calendar, with no timezone attached. */
export interface CalendarDate {
  year: number;
  /** 1-12, not the 0-11 `Date` uses. */
  month: number;
  day: number;
}

/** Half-open `[startMinute, endMinute)` in minutes from local midnight. */
export interface MinuteInterval {
  startMinute: number;
  endMinute: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatterCache.set(timeZone, formatter);
    return formatter;
  } catch {
    // `Location.timezone` is free text in the DB; a bad value must not surface
    // as an opaque RangeError from deep inside slot generation.
    throw new InvalidStateError(`Location has an unknown timezone: "${timeZone}"`);
  }
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  minuteOfDay: number;
  second: number;
}

/** Wall-clock reading of an instant in `timeZone`. */
export function localPartsOf(instant: Date, timeZone: string): LocalParts {
  const parts = formatterFor(timeZone).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((candidate) => candidate.type === type);
    return part ? Number(part.value) : 0;
  };
  const hour = read("hour");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    // `hourCycle: "h23"` keeps midnight at 0 rather than the 24 `hour12: false` gives.
    minuteOfDay: (hour % 24) * 60 + read("minute"),
    second: read("second"),
  };
}

/** The calendar date an instant falls on, as seen from `timeZone`. */
export function calendarDateOf(instant: Date, timeZone: string): CalendarDate {
  const { year, month, day } = localPartsOf(instant, timeZone);
  return { year, month, day };
}

/**
 * Offset of `timeZone` at a given instant, in minutes east of UTC
 * (Montreal is -300 in winter, -240 in summer).
 */
export function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const local = localPartsOf(instant, timeZone);
  const asIfUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    Math.floor(local.minuteOfDay / 60),
    local.minuteOfDay % 60,
    local.second
  );
  return (asIfUtc - instant.getTime()) / 60_000;
}

/**
 * Convert a local wall-clock time to the instant it names.
 *
 * Returns `null` when that wall clock does not exist — the spring-forward gap,
 * where 02:30 is skipped entirely. Ambiguous times (the fall-back hour, which
 * happens twice) resolve to the FIRST occurrence, i.e. the pre-transition offset
 * still in effect (EDT rather than EST). Both are settled policy, not accidents.
 *
 * The two passes are the standard trick: guess with the offset in force at the
 * naive instant, then re-read the offset at that result in case the guess landed
 * on the other side of a transition.
 */
export function localMinutesToUtc(
  date: CalendarDate,
  minuteOfDay: number,
  timeZone: string
): Date | null {
  const naive = Date.UTC(
    date.year,
    date.month - 1,
    date.day,
    Math.floor(minuteOfDay / 60),
    minuteOfDay % 60
  );

  const firstOffset = timeZoneOffsetMinutes(new Date(naive), timeZone);
  const firstGuess = new Date(naive - firstOffset * 60_000);
  const secondOffset = timeZoneOffsetMinutes(firstGuess, timeZone);
  const candidate =
    secondOffset === firstOffset ? firstGuess : new Date(naive - secondOffset * 60_000);

  // Round-trip check: if reading the candidate back does not reproduce the wall
  // clock we asked for, that wall clock never happens on this date.
  const readBack = localPartsOf(candidate, timeZone);
  const matches =
    readBack.year === date.year &&
    readBack.month === date.month &&
    readBack.day === date.day &&
    readBack.minuteOfDay === minuteOfDay % MINUTES_PER_DAY;

  return matches ? candidate : null;
}

/** 0 = Sunday … 6 = Saturday, matching `AvailabilityRule.weekday`. */
export function weekdayOf(date: CalendarDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

/**
 * UTC midnight of a calendar date. `AvailabilityException.date` is a `@db.Date`,
 * which Prisma reads back as exactly this, so it is also the right value to hand
 * the exception range query and the rules' `activeOn` filter.
 */
export function toUtcMidnight(date: CalendarDate): Date {
  return new Date(Date.UTC(date.year, date.month - 1, date.day));
}

/** True when a `@db.Date` column refers to this calendar date. */
export function isSameCalendarDate(columnValue: Date, date: CalendarDate): boolean {
  return (
    columnValue.getUTCFullYear() === date.year &&
    columnValue.getUTCMonth() === date.month - 1 &&
    columnValue.getUTCDate() === date.day
  );
}

export function parseCalendarDate(value: string): CalendarDate {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

/** Sort, clamp to the day, drop empties, and merge anything touching or overlapping. */
export function normalizeIntervals(intervals: MinuteInterval[]): MinuteInterval[] {
  const clamped = intervals
    .map((interval) => ({
      startMinute: Math.max(0, interval.startMinute),
      endMinute: Math.min(MINUTES_PER_DAY, interval.endMinute),
    }))
    .filter((interval) => interval.endMinute > interval.startMinute)
    .sort((a, b) => a.startMinute - b.startMinute);

  const merged: MinuteInterval[] = [];
  for (const interval of clamped) {
    const last = merged[merged.length - 1];
    if (last && interval.startMinute <= last.endMinute) {
      last.endMinute = Math.max(last.endMinute, interval.endMinute);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

/**
 * `base` minus `blocks`. A block landing in the middle of a working window
 * splits it in two, which is why this cannot be a simple filter.
 */
export function subtractIntervals(
  base: MinuteInterval[],
  blocks: MinuteInterval[]
): MinuteInterval[] {
  const normalizedBlocks = normalizeIntervals(blocks);
  let remaining = normalizeIntervals(base);

  for (const block of normalizedBlocks) {
    const next: MinuteInterval[] = [];
    for (const interval of remaining) {
      const overlaps =
        block.startMinute < interval.endMinute && block.endMinute > interval.startMinute;
      if (!overlaps) {
        next.push(interval);
        continue;
      }
      if (block.startMinute > interval.startMinute) {
        next.push({ startMinute: interval.startMinute, endMinute: block.startMinute });
      }
      if (block.endMinute < interval.endMinute) {
        next.push({ startMinute: block.endMinute, endMinute: interval.endMinute });
      }
    }
    remaining = next;
  }
  return remaining;
}

/**
 * Start minutes inside `interval` that sit on the `stepMinutes` grid (anchored to
 * local midnight, so shifts starting at 09:10 still produce 09:15 / 09:30 …) and
 * leave room for the full `durationMinutes` before the interval ends.
 */
export function generateStartMinutes(
  interval: MinuteInterval,
  durationMinutes: number,
  stepMinutes: number
): number[] {
  const starts: number[] = [];
  const first = Math.ceil(interval.startMinute / stepMinutes) * stepMinutes;
  for (let start = first; start + durationMinutes <= interval.endMinute; start += stepMinutes) {
    starts.push(start);
  }
  return starts;
}

/** Half-open overlap test on instants: touching end-to-start does NOT overlap. */
export function instantsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  return aStart.getTime() < bEnd.getTime() && aEnd.getTime() > bStart.getTime();
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}
