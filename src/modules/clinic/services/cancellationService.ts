import type { Appointment } from "@/modules/clinic/types/appointment";
import type { CancelByTokenInput } from "@/modules/clinic/validators/appointmentSchema";
import * as appointmentRepository from "@/modules/clinic/repositories/appointmentRepository";
import { CancellationClosedError, NotFoundError } from "@/modules/clinic/constants/errors";
import { CANCELLATION_CUTOFF_MINUTES } from "@/modules/clinic/constants";

// Self-serve cancellation, deliberately its OWN service rather than a pair of
// functions on `appointmentService`:
//
//  1. Different trust model. Every other clinic entry point is either public
//     data or an authenticated admin; this one authorizes a stranger holding a
//     64-hex bearer token from an email. Keeping it in one small file makes the
//     whole attack surface readable at a glance.
//  2. Different policy. The cancellation window is a business rule that belongs
//     next to the token check, not buried in the booking orchestrator.
//  3. `appointmentService` already owns booking end-to-end; adding a second
//     unrelated flow to it works against CONTRIBUTING.md §4.
//
// Admin-side cancellation stays in `appointmentService.setAppointmentStatus` —
// that path is authenticated and intentionally has no cutoff.

/** Why a token could not be used, for the page the client lands on. */
export interface CancellationPreview {
  appointment: Appointment;
  canCancel: boolean;
  /** Present only when `canCancel` is false. */
  reason?: string;
}

function minutesUntil(startsAt: Date, now: Date): number {
  return (startsAt.getTime() - now.getTime()) / 60_000;
}

/**
 * Why this appointment can or cannot be cancelled right now.
 *
 * The cancel link opens a confirmation page before anything changes, so the
 * checks are exposed as a preview as well as enforced on submit — a client who
 * clicks a stale link gets an explanation instead of a failure.
 */
function evaluate(appointment: Appointment, now: Date): CancellationPreview {
  if (appointment.status === "cancelled") {
    return { appointment, canCancel: false, reason: "This appointment is already cancelled" };
  }
  if (appointment.status !== "confirmed") {
    return {
      appointment,
      canCancel: false,
      reason: "This appointment has already taken place",
    };
  }

  const remaining = minutesUntil(appointment.startsAt, now);
  if (remaining <= 0) {
    return {
      appointment,
      canCancel: false,
      reason: "This appointment has already started",
    };
  }
  if (remaining < CANCELLATION_CUTOFF_MINUTES) {
    const hours = Math.round(CANCELLATION_CUTOFF_MINUTES / 60);
    return {
      appointment,
      canCancel: false,
      reason: `Appointments can only be cancelled online more than ${hours} hours ahead — please call the clinic`,
    };
  }

  return { appointment, canCancel: true };
}

async function requireByToken(cancellationToken: string): Promise<Appointment> {
  const appointment =
    await appointmentRepository.findAppointmentByCancellationToken(cancellationToken);
  // A wrong token and a deleted appointment are the same answer on purpose:
  // the token is a credential, so this must not confirm which one it was.
  if (!appointment) throw new NotFoundError("Appointment");
  return appointment;
}

/** Read-only: render the "cancel your appointment?" page. Changes nothing. */
export async function previewCancellation(
  cancellationToken: string,
  now: Date = new Date()
): Promise<CancellationPreview> {
  return evaluate(await requireByToken(cancellationToken), now);
}

/**
 * Cancel via the emailed link.
 *
 * The `BookingPayment` row is left alone: nothing was collected in v0, so a
 * cancelled booking simply stays `pending` and an admin closes it out from the
 * reconciliation view. `reason` is accepted from the form but has nowhere to be
 * stored yet — there is no cancellation-reason column — so it is not persisted.
 */
export async function cancelByToken(
  input: CancelByTokenInput,
  now: Date = new Date()
): Promise<Appointment> {
  const appointment = await requireByToken(input.cancellationToken);
  const verdict = evaluate(appointment, now);
  if (!verdict.canCancel) {
    throw new CancellationClosedError(verdict.reason ?? "This appointment cannot be cancelled");
  }
  return appointmentRepository.updateAppointmentStatus(appointment.id, "cancelled");
}
