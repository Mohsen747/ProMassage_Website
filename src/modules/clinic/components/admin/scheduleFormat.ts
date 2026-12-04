import type { BookingReadiness } from "@/modules/clinic/services/practitionerAdminService";

// Pure display helpers for the therapist schedule admin. Minutes are from LOCAL
// midnight, as stored on AvailabilityRule / AvailabilityException.

/** Index = weekday number stored in the DB (0 = Sunday). */
export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** Monday-first display order for the weekly grid. */
export const WEEKDAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const READINESS_LABEL: Record<BookingReadiness, string> = {
  bookable: "Bookable online",
  inactive: "Inactive",
  no_services: "No treatments selected",
  no_hours: "No weekly hours",
};

export const READINESS_CLASS: Record<BookingReadiness, string> = {
  bookable: "bg-brand-100 text-brand-700",
  inactive: "bg-stone-100 text-stone-600",
  no_services: "bg-amber-100 text-amber-800",
  no_hours: "bg-amber-100 text-amber-800",
};

/** 540 → "09:00" (the value format of `<input type="time">`). 1440 → "24:00". */
export function minuteToTimeInput(minute: number): string {
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** "09:00" → 540; anything that is not a real HH:MM time → null. */
export function timeInputToMinute(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes > 0)) return null;
  return hours * 60 + minutes;
}

/** "09:00–17:00" for a read-only summary. */
export function formatShift(startMinute: number, endMinute: number): string {
  return `${minuteToTimeInput(startMinute)}–${minuteToTimeInput(endMinute)}`;
}
