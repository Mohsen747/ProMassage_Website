"use server";

import {
  bookAppointmentSchema,
  confirmationCodeSchema,
} from "@/modules/clinic/validators/appointmentSchema";
import { slotQuerySchema } from "@/modules/clinic/validators/availabilitySchema";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import * as availabilityService from "@/modules/clinic/services/availabilityService";
import type { BookingConfirmation } from "@/modules/clinic/services/appointmentService";
import type { BookableSlot } from "@/modules/clinic/services/availabilityService";
import * as bookingNotificationService from "@/modules/clinic/services/bookingNotificationService";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";
import { runPublicAction } from "@/shared/abuse/publicAction";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";
import { isPointeClaireBookingEnabled } from "@/config/booking";
import { OnlineBookingDisabledError } from "@/modules/clinic/constants/errors";

/** Shared refusal while on-site booking is off (config/booking.ts). */
function bookingDisabledResult(): ActionResult<never> {
  const error = new OnlineBookingDisabledError();
  return { ok: false, error: error.message, code: error.code };
}

// Public, guest-facing booking API for the Hymus location. No session is read
// anywhere in this file — clinic booking is deliberately guest-only (README),
// unlike academy enrollment, which is auth-gated.
//
// No try/catch here on purpose: `runAction` catches `AppError`, and every clinic
// error extends it, so `SlotUnavailableError` and friends already reach the
// client with their own message and code.

/**
 * Submit a booking. `startsAt` comes from a slot this same module produced, but
 * `bookAppointment` re-checks it against live availability regardless, so a
 * tampered instant is rejected rather than trusted.
 *
 * The page language is read server-side and stored on the appointment; the
 * confirmation + therapist emails go out after the booking is committed and
 * can never fail it (best-effort, see bookingNotificationService).
 */
export async function submitBookingAction(
  input: unknown
): Promise<ActionResult<BookingConfirmation>> {
  // Checked before validation and rate limiting: nothing is read or counted.
  if (!isPointeClaireBookingEnabled()) return bookingDisabledResult();
  return runPublicAction({
    policy: SUBMISSION_POLICIES.booking,
    schema: bookAppointmentSchema,
    input,
    emailOf: (form) => form.clientEmail,
    handler: async (form) => {
      const locale = await getRequestLocaleSafe();
      const confirmation = await appointmentService.bookAppointment(form, new Date(), locale);
      await bookingNotificationService.notifyBookingConfirmed(confirmation);
      return confirmation;
    },
  });
}

/**
 * Public confirmation page lookup. The code is the only credential, so this
 * returns the same shape the booking response did — a client refreshing that
 * page sees exactly what the confirmation said.
 */
export async function lookupBookingAction(
  confirmationCode: unknown
): Promise<ActionResult<BookingConfirmation>> {
  return runAction({
    schema: confirmationCodeSchema,
    input: confirmationCode,
    handler: async (code) => {
      const appointment = await appointmentService.getAppointmentByConfirmationCode(code);
      return appointmentService.buildConfirmation(appointment);
    },
  });
}

/** Bookable start times for one practitioner, treatment and local calendar day. */
export async function getBookableSlotsAction(
  input: unknown
): Promise<ActionResult<BookableSlot[]>> {
  if (!isPointeClaireBookingEnabled()) return bookingDisabledResult();
  return runAction({
    schema: slotQuerySchema,
    input,
    handler: (query) => availabilityService.getBookableSlots(query),
  });
}
