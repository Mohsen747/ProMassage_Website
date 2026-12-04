import type { Appointment } from "@/modules/clinic/types/appointment";
import type { BookingConfirmation } from "@/modules/clinic/services/appointmentService";
import { buildConfirmation } from "@/modules/clinic/services/appointmentService";
import { CANCELLATION_CUTOFF_MINUTES } from "@/modules/clinic/constants";
import * as emailService from "@/modules/marketing/services/emailService";
import {
  toEmailLocale,
  type BookingEmailDetails,
  type EmailDeliveryOutcome,
} from "@/modules/marketing/types/email";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";

// Booking emails, sent AFTER the booking or cancellation has been committed.
// Best-effort by contract: `emailService` never throws, and anything thrown
// while gathering details is caught here, so a mail problem can never turn a
// successful booking into an error for the client.

export interface BookingNotificationResult {
  client: EmailDeliveryOutcome;
  therapist: EmailDeliveryOutcome;
}

const FAILED: BookingNotificationResult = { client: "failed", therapist: "failed" };

/** Pure: the appointment facts every booking email shares. */
export function toBookingEmailDetails(confirmation: BookingConfirmation): BookingEmailDetails {
  const { appointment } = confirmation;
  return {
    clientFirstName: appointment.clientFirstName,
    clientLastName: appointment.clientLastName,
    serviceName: appointment.serviceNameEn,
    practitionerName: confirmation.practitionerName,
    startsAt: appointment.startsAt,
    timezone: confirmation.timezone,
    locationName: confirmation.locationName,
    locationAddress: confirmation.locationAddress,
    priceCents: appointment.priceCents,
    currency: appointment.currency,
    confirmationCode: appointment.confirmationCode,
  };
}

/** Client confirmation (with cancel link) + therapist alert. */
export async function notifyBookingConfirmed(
  confirmation: BookingConfirmation
): Promise<BookingNotificationResult> {
  try {
    const { appointment } = confirmation;
    const locale = toEmailLocale(appointment.clientLocale);
    const details = toBookingEmailDetails(confirmation);

    const [client, therapist] = await Promise.all([
      emailService.sendBookingConfirmation({
        to: appointment.clientEmail,
        locale,
        details,
        confirmationUrl: getLocalizedSiteUrl(`/book/confirmation/${appointment.confirmationCode}`, locale),
        cancelUrl: getLocalizedSiteUrl(`/book/cancel/${appointment.cancellationToken}`, locale),
        cancelCutoffHours: Math.round(CANCELLATION_CUTOFF_MINUTES / 60),
      }),
      emailService.sendTherapistBookingAlert({
        to: confirmation.practitionerEmail,
        details,
        clientEmail: appointment.clientEmail,
        clientPhone: appointment.clientPhone,
        clientNotes: appointment.clientNotes,
      }),
    ]);
    return { client, therapist };
  } catch {
    console.error("[email] booking.confirmed: could not prepare notifications");
    return FAILED;
  }
}

/** Client cancellation notice + therapist notice, whoever cancelled. */
export async function notifyBookingCancelled(
  appointment: Appointment
): Promise<BookingNotificationResult> {
  try {
    const confirmation = await buildConfirmation(appointment);
    const locale = toEmailLocale(appointment.clientLocale);
    const details = toBookingEmailDetails(confirmation);

    const [client, therapist] = await Promise.all([
      emailService.sendBookingCancellation({
        to: appointment.clientEmail,
        locale,
        details,
        bookUrl: getLocalizedSiteUrl("/book", locale),
      }),
      emailService.sendTherapistCancellation({ to: confirmation.practitionerEmail, details }),
    ]);
    return { client, therapist };
  } catch {
    console.error("[email] booking.cancelled: could not prepare notifications");
    return FAILED;
  }
}
