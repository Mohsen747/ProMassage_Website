import { z } from "zod";
import { calendarDateSchema, minuteOfDaySchema } from "@/modules/clinic/validators/availabilitySchema";

// Admin input for a therapist's schedule: the weekly hours grid and dated time
// off / extra shifts. Minutes are from LOCAL midnight (540 = 09:00), matching
// the AvailabilityRule / AvailabilityException columns.

const weeklyShiftSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    startMinute: minuteOfDaySchema,
    endMinute: minuteOfDaySchema,
  })
  .refine((shift) => shift.endMinute > shift.startMinute, {
    message: "A shift must end after it starts",
    path: ["endMinute"],
  });

/** Two shifts on the same weekday may touch but not overlap. */
function hasOverlappingShifts(shifts: z.infer<typeof weeklyShiftSchema>[]): boolean {
  const sorted = [...shifts].sort(
    (a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute
  );
  return sorted.some((shift, index) => {
    const previous = sorted[index - 1];
    return (
      previous !== undefined &&
      previous.weekday === shift.weekday &&
      shift.startMinute < previous.endMinute
    );
  });
}

/** The full weekly pattern; an empty list means "no regular hours". */
export const weeklyHoursSchema = z
  .object({ shifts: z.array(weeklyShiftSchema).max(42) })
  .refine((value) => !hasOverlappingShifts(value.shifts), {
    message: "Shifts on the same day must not overlap",
    path: ["shifts"],
  });

/**
 * One dated override:
 *   block + no times → whole day off
 *   block + times    → partial block
 *   extra + times    → an added shift (times required)
 */
export const timeOffSchema = z
  .object({
    date: calendarDateSchema,
    kind: z.enum(["block", "extra"]),
    startMinute: minuteOfDaySchema.nullable(),
    endMinute: minuteOfDaySchema.nullable(),
    note: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((value) => (value ? value : null)),
  })
  .refine((value) => (value.startMinute === null) === (value.endMinute === null), {
    message: "Give both a start and an end time, or neither",
    path: ["endMinute"],
  })
  .refine((value) => value.kind === "block" || value.startMinute !== null, {
    message: "An extra shift needs a start and an end time",
    path: ["startMinute"],
  })
  .refine(
    (value) =>
      value.startMinute === null ||
      value.endMinute === null ||
      value.endMinute > value.startMinute,
    { message: "End time must be after start time", path: ["endMinute"] }
  );

export type WeeklyHoursInput = z.infer<typeof weeklyHoursSchema>;
export type WeeklyShiftInput = z.infer<typeof weeklyShiftSchema>;
export type TimeOffInput = z.infer<typeof timeOffSchema>;
