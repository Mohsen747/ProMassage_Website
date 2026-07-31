import { z } from "zod";
import { idSchema } from "@/shared/validators/common";
import { MINUTES_PER_DAY } from "@/modules/clinic/constants";
import { serviceSlugSchema } from "@/modules/clinic/validators/appointmentSchema";

// Inputs for reading availability. Dates here are LOCAL CALENDAR DATES, not
// instants: "which slots are open on the 14th" is a question about the clinic's
// own calendar, and a `Date` would silently answer it in the server's timezone.

/** `YYYY-MM-DD` in the location's timezone. */
export const calendarDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const asUtc = new Date(Date.UTC(year, month - 1, day));
    // Rejects 2026-02-30 and friends, which `Date` would roll over silently.
    return (
      asUtc.getUTCFullYear() === year &&
      asUtc.getUTCMonth() === month - 1 &&
      asUtc.getUTCDate() === day
    );
  }, "Not a real calendar date");

/** Minutes from local midnight; `MINUTES_PER_DAY` itself is a valid end-of-day. */
export const minuteOfDaySchema = z.number().int().min(0).max(MINUTES_PER_DAY);

/** Slots for one practitioner + treatment on one local day (the booking picker). */
export const slotQuerySchema = z.object({
  locationId: idSchema,
  practitionerId: idSchema,
  serviceSlug: serviceSlugSchema,
  date: calendarDateSchema,
});

/**
 * Same question across a span of days, for a calendar view. Capped at 62 days so
 * one request cannot fan out into hundreds of availability queries.
 */
export const slotRangeQuerySchema = z
  .object({
    locationId: idSchema,
    practitionerId: idSchema,
    serviceSlug: serviceSlugSchema,
    from: calendarDateSchema,
    to: calendarDateSchema,
  })
  .refine((v) => v.to >= v.from, {
    message: "End date must be on or after the start date",
    path: ["to"],
  })
  .refine((v) => {
    const days =
      (Date.parse(`${v.to}T00:00:00Z`) - Date.parse(`${v.from}T00:00:00Z`)) / 86_400_000;
    return days <= 62;
  }, {
    message: "Range must not exceed 62 days",
    path: ["to"],
  });

export type SlotQueryInput = z.infer<typeof slotQuerySchema>;
export type SlotRangeQueryInput = z.infer<typeof slotRangeQuerySchema>;
