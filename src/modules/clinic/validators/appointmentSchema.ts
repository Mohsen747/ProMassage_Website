import { z } from "zod";
import { emailSchema, idSchema, phoneSchema } from "@/shared/validators/common";
import { SERVICE_SLUGS } from "@/data/serviceBase";

// Public booking form for the Hymus location, plus the lookups and status
// changes built on top of it. Kirkland stays on JaneApp and never reaches here.

/**
 * The catalog in `src/data/serviceBase.ts` is the source of truth and there is
 * no Service table, so this enum is the only thing standing between a typo and
 * an unbookable appointment row (schema comment on `PractitionerService`).
 */
export const serviceSlugSchema = z.enum(SERVICE_SLUGS);

export const appointmentStatusSchema = z.enum([
  "confirmed",
  "cancelled",
  "completed",
  "no_show",
]);

/**
 * Public booking submit. `startsAt` is an absolute instant (the UI sends the
 * ISO string of a slot the availability service produced), never a local
 * wall-clock string — timezone conversion happens once, during slot generation.
 * The service re-checks the slot regardless, so a tampered value cannot book.
 */
export const bookAppointmentSchema = z.object({
  locationId: idSchema,
  practitionerId: idSchema,
  serviceSlug: serviceSlugSchema,
  startsAt: z.coerce.date(),
  clientFirstName: z.string().trim().min(1).max(60),
  clientLastName: z.string().trim().min(1).max(60),
  clientEmail: emailSchema,
  clientPhone: phoneSchema,
  clientNotes: z.string().trim().max(1000).optional(),
});

/** Public confirmation page lookup. Codes are 8 chars from an I/O/0/1-free alphabet. */
export const confirmationCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{8}$/, "Invalid confirmation code");

/** Self-serve cancel link. The token is the bearer credential — no login. */
export const cancelByTokenSchema = z.object({
  cancellationToken: z.string().trim().regex(/^[0-9a-f]{64}$/, "Invalid cancellation link"),
  reason: z.string().trim().max(500).optional(),
});

/** Admin-side cancel / complete / no-show, addressed by id instead of token. */
export const setAppointmentStatusSchema = z.object({
  appointmentId: idSchema,
  status: appointmentStatusSchema,
});

/** Admin day sheet / calendar range. Bounded so one request cannot scan a year. */
export const appointmentRangeSchema = z
  .object({
    locationId: idSchema,
    practitionerId: idSchema.optional(),
    from: z.coerce.date(),
    to: z.coerce.date(),
  })
  .refine((v) => v.to > v.from, {
    message: "End of range must be after its start",
    path: ["to"],
  })
  .refine((v) => v.to.getTime() - v.from.getTime() <= 92 * 24 * 60 * 60 * 1000, {
    message: "Range must not exceed 92 days",
    path: ["to"],
  });

export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
export type CancelByTokenInput = z.infer<typeof cancelByTokenSchema>;
export type SetAppointmentStatusInput = z.infer<typeof setAppointmentStatusSchema>;
export type AppointmentRangeInput = z.infer<typeof appointmentRangeSchema>;
