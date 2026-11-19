// Display formatting for booking UI. Every instant is rendered through the
// LOCATION's timezone, never the browser's or the server's: a client in another
// province must still see the hour they are expected at the clinic.
//
// Clinic cannot import the Academy module's `statusMeta` formatter
// (CONTRIBUTING.md §15), and that one is timezone-naive anyway.

import type { AppointmentStatus } from "@/modules/clinic/types/appointment";
import type { BookingPaymentStatus } from "@/modules/clinic/types/bookingPayment";

/** "9:00 a.m." — the label on a slot button. */
export function formatTime(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  }).format(instant);
}

/** "Monday, August 3, 2026" */
export function formatDateLong(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(instant);
}

/** "Mon, Aug 3, 9:00 a.m." — compact enough for an admin table cell. */
export function formatDateTimeShort(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(instant);
}

/** 11000 → "$110.00". Integer cents in, never floats. */
export function formatPrice(amountCents: number, currency = "CAD"): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
  }).format(amountCents / 100);
}

/**
 * Today's calendar date in a timezone, as `YYYY-MM-DD`.
 *
 * `en-CA` formats as ISO already, but the parts are assembled explicitly rather
 * than relying on that: this string is fed straight to `calendarDateSchema` and
 * to a `<input type="date">`, both of which reject anything else.
 */
export function todayInTimezone(timezone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const find = (type: string): string => parts.find((part) => part.type === type)?.value ?? "";
  return `${find("year")}-${find("month")}-${find("day")}`;
}

/**
 * Step a `YYYY-MM-DD` string by whole days. Done in UTC so it is pure calendar
 * arithmetic — no timezone is involved in "the day after the 3rd", and going
 * through a local `Date` would let a DST shift move the answer.
 */
export function shiftCalendarDate(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** "Monday, August 3, 2026" from a `YYYY-MM-DD` string, without timezone drift. */
export function formatCalendarDate(date: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Catalog slug → readable title, for pickers ("hot-stone-therapy" → "Hot Stone Therapy"). */
export function humanizeServiceSlug(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
  no_show: "No-show",
};

export const APPOINTMENT_STATUS_CLASS: Record<AppointmentStatus, string> = {
  confirmed: "bg-brand-100 text-brand-700",
  cancelled: "bg-stone-100 text-stone-500",
  completed: "bg-emerald-100 text-emerald-700",
  no_show: "bg-amber-100 text-amber-700",
};

export const PAYMENT_STATUS_LABEL: Record<BookingPaymentStatus, string> = {
  pending: "Unpaid",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};
