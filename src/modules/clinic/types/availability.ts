export type AvailabilityExceptionKind = "block" | "extra";

/**
 * Recurring weekly working hours. `startMinute`/`endMinute` are minutes from
 * LOCAL midnight (540 = 09:00), not DateTimes, so a rule survives DST unchanged.
 * `weekday` is 0 = Sunday … 6 = Saturday (a plain number — the DB column is Int).
 */
export interface AvailabilityRule {
  id: string;
  practitionerId: string;
  locationId: string;
  weekday: number;
  startMinute: number;
  endMinute: number;
  /** Both null = the rule always applies. */
  effectiveFrom: Date | null;
  effectiveUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * A dated override on top of the weekly rules:
 *   block + null start/end → whole day off
 *   block + start/end      → partial block
 *   extra + start/end      → an added shift
 */
export interface AvailabilityException {
  id: string;
  practitionerId: string;
  /** Local calendar date; the time-of-day component is ignored. */
  date: Date;
  kind: AvailabilityExceptionKind;
  startMinute: number | null;
  endMinute: number | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}
