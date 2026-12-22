import { z } from "zod";
import { idSchema } from "@/shared/validators/common";

// Admin "record payment" input. v0 has no gateway: an admin states what was
// collected at the front desk, so every field here is an assertion by a human
// and none of it comes from a provider callback.

export const bookingPaymentStatusSchema = z.enum(["pending", "paid", "failed", "refunded"]);

export const bookingPaymentProviderSchema = z.enum(["square", "manual"]);

/**
 * `collectedByUserId` is NOT taken from the form in practice — the server action
 * fills it from the session. It stays optional here so a backfill or a script
 * can still attribute a row explicitly.
 */
export const recordBookingPaymentSchema = z.object({
  appointmentId: idSchema,
  status: bookingPaymentStatusSchema,
  methodNote: z.string().trim().max(120).optional(),
  collectedByUserId: idSchema.optional(),
});

/** Admin reconciliation list ("show me everything still unpaid"). */
export const bookingPaymentFilterSchema = z.object({
  status: bookingPaymentStatusSchema.default("pending"),
});

export type RecordBookingPaymentInput = z.infer<typeof recordBookingPaymentSchema>;
export type BookingPaymentFilterInput = z.infer<typeof bookingPaymentFilterSchema>;
