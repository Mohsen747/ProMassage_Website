import type { BookingPayment } from "@/modules/clinic/types/bookingPayment";
import type {
  BookingPaymentFilterInput,
  RecordBookingPaymentInput,
} from "@/modules/clinic/validators/bookingPaymentSchema";
import * as bookingPaymentRepository from "@/modules/clinic/repositories/bookingPaymentRepository";
import * as appointmentRepository from "@/modules/clinic/repositories/appointmentRepository";
import { InvalidStateError, NotFoundError } from "@/modules/clinic/constants/errors";

// In-person settlement. No gateway, no webhook: an admin records what was
// collected at the front desk, and `paidAt` is stamped by the repository so the
// audit trail cannot claim a payment time for a row that is not paid.

/**
 * Record (or correct) what was collected for an appointment.
 *
 * `collectedByUserId` should come from the session rather than the form —
 * "who took the money" is not something a client-side field gets to assert.
 */
export async function recordBookingPayment(
  input: RecordBookingPaymentInput,
  collectedByUserId?: string
): Promise<BookingPayment> {
  const appointment = await appointmentRepository.findAppointmentById(input.appointmentId);
  if (!appointment) throw new NotFoundError("Appointment");

  if (input.status === "paid" && appointment.status === "cancelled") {
    throw new InvalidStateError("This appointment was cancelled — reinstate it before taking payment");
  }

  return bookingPaymentRepository.settleBookingPayment(input.appointmentId, {
    status: input.status,
    methodNote: input.methodNote ?? null,
    collectedByUserId: collectedByUserId ?? input.collectedByUserId ?? null,
  });
}

export async function getBookingPayment(appointmentId: string): Promise<BookingPayment> {
  const payment = await bookingPaymentRepository.findBookingPaymentByAppointment(appointmentId);
  if (!payment) throw new NotFoundError("BookingPayment");
  return payment;
}

/**
 * Reconciliation list — defaults to everything still owed, oldest first.
 * Payments for cancelled appointments are excluded by the repository: nothing is
 * owed for a treatment that never happened.
 */
export async function listBookingPayments(
  filter: BookingPaymentFilterInput
): Promise<BookingPayment[]> {
  return bookingPaymentRepository.findBookingPaymentsByStatus(filter.status);
}

/** Total still owed, in cents — the number on the admin dashboard tile. */
export async function sumOutstandingCents(): Promise<number> {
  const pending = await bookingPaymentRepository.findBookingPaymentsByStatus("pending");
  return pending.reduce((total, payment) => total + payment.amountCents, 0);
}
