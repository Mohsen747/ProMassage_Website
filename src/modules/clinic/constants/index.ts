// Booking policy constants for the Clinic module. They live here rather than
// inline in the services so the numbers behind "why can't I book that?" are all
// in one readable place, and so tests can reference them instead of magic values.

/**
 * Grid that bookable start times snap to, in minutes from local midnight.
 * A 15-minute grid offers 9:00 / 9:15 / 9:30 … within a shift, so a cancellation
 * leaves a gap other bookings can still fill.
 */
export const SLOT_INTERVAL_MINUTES = 15;

/**
 * Minimum notice before an appointment may start. Slots inside this window are
 * neither offered nor accepted — the therapist gets no login in v0 and needs
 * time to read the booking email.
 */
export const MIN_BOOKING_LEAD_MINUTES = 120;

/**
 * How far ahead of the start time the self-serve cancel link stops working.
 * Later cancellations must go through the clinic by phone, so a same-day no-show
 * is a conversation rather than a silent row change.
 */
export const CANCELLATION_CUTOFF_MINUTES = 24 * 60;

/** Currency for every clinic price; the catalog is CAD-only. */
export const DEFAULT_CURRENCY = "CAD";

/**
 * How far past a day's local boundaries appointment queries reach when checking
 * for conflicts. It only has to exceed the longest appointment plus the largest
 * practitioner buffer; a full day is comfortably over that and keeps the query
 * a single fixed range.
 */
export const CONFLICT_QUERY_PADDING_MINUTES = 24 * 60;

/** Upper bound for any minute-of-day value (exclusive). */
export const MINUTES_PER_DAY = 24 * 60;
