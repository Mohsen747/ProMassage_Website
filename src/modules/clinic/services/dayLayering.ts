import type {
  AvailabilityException,
  AvailabilityRule,
} from "@/modules/clinic/types/availability";
import {
  isSameCalendarDate,
  normalizeIntervals,
  subtractIntervals,
  toUtcMidnight,
  weekdayOf,
  type CalendarDate,
  type MinuteInterval,
} from "@/modules/clinic/services/slotMath";

// Pure day layering: which minutes of one local day a practitioner works, given
// their weekly rules and dated exceptions. No repositories, no clock — the
// booking engine and anything that must agree with it (an impact checker, say)
// call this one function rather than re-deriving the rules.

/** The rule fields layering reads; full `AvailabilityRule` rows satisfy this. */
export type LayeringRule = Pick<
  AvailabilityRule,
  "weekday" | "startMinute" | "endMinute" | "effectiveFrom" | "effectiveUntil"
>;

/** The exception fields layering reads; full `AvailabilityException` rows satisfy this. */
export type LayeringException = Pick<
  AvailabilityException,
  "date" | "kind" | "startMinute" | "endMinute"
>;

/**
 * Named-field input so later layers (time off, a location filter) can be added
 * as optional properties without touching existing callers.
 */
export interface DayLayeringInput {
  rules: LayeringRule[];
  exceptions: LayeringException[];
  date: CalendarDate;
}

/**
 * Working windows for one local day, in minutes from local midnight.
 *
 * Layering, in order: weekly rules for that weekday (within their validity
 * window) → plus `extra` exceptions → minus `block` exceptions. A `block` with
 * null start/end is a whole day off and wipes everything, including any `extra`
 * on the same date; that ordering is deliberate — "I'm away that day" should
 * beat a stale added shift.
 *
 * Rules and exceptions for other days may be passed in; they are filtered out
 * here, so a caller can hand over a whole week's rows unchanged.
 */
export function buildDayWorkingIntervals({
  rules,
  exceptions,
  date,
}: DayLayeringInput): MinuteInterval[] {
  const weekday = weekdayOf(date);
  const dayAsUtcMidnight = toUtcMidnight(date);

  const weeklyIntervals = rules
    .filter((rule) => rule.weekday === weekday && isRuleActiveOn(rule, dayAsUtcMidnight))
    .map((rule) => ({ startMinute: rule.startMinute, endMinute: rule.endMinute }));

  const forThisDay = exceptions.filter((exception) => isSameCalendarDate(exception.date, date));

  const wholeDayOff = forThisDay.some(
    (exception) =>
      exception.kind === "block" &&
      exception.startMinute === null &&
      exception.endMinute === null
  );
  if (wholeDayOff) return [];

  const extras = forThisDay
    .filter((exception) => exception.kind === "extra")
    .map(toInterval)
    .filter((interval): interval is MinuteInterval => interval !== null);

  const blocks = forThisDay
    .filter((exception) => exception.kind === "block")
    .map(toInterval)
    .filter((interval): interval is MinuteInterval => interval !== null);

  return subtractIntervals(normalizeIntervals([...weeklyIntervals, ...extras]), blocks);
}

/**
 * Mirrors the repository's `activeOn` filter exactly: null is unbounded, and
 * both ends are inclusive against UTC midnight of the local date.
 */
function isRuleActiveOn(rule: LayeringRule, dayAsUtcMidnight: Date): boolean {
  const day = dayAsUtcMidnight.getTime();
  const startsOk = rule.effectiveFrom === null || rule.effectiveFrom.getTime() <= day;
  const endsOk = rule.effectiveUntil === null || rule.effectiveUntil.getTime() >= day;
  return startsOk && endsOk;
}

/** A partial exception needs both bounds to mean anything; half-filled rows are ignored. */
function toInterval(exception: LayeringException): MinuteInterval | null {
  if (exception.startMinute === null || exception.endMinute === null) return null;
  return { startMinute: exception.startMinute, endMinute: exception.endMinute };
}
