import type { Appointment } from "@/modules/clinic/types/appointment";
import type { BookingPayment } from "@/modules/clinic/types/bookingPayment";
import type {
  AppointmentRangeInput,
  BookAppointmentInput,
  SetAppointmentStatusInput,
} from "@/modules/clinic/validators/appointmentSchema";
import * as appointmentRepository from "@/modules/clinic/repositories/appointmentRepository";
import * as bookingPaymentRepository from "@/modules/clinic/repositories/bookingPaymentRepository";
import * as locationRepository from "@/modules/clinic/repositories/locationRepository";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import { NotFoundError } from "@/modules/clinic/constants/errors";
import { assertSlotAvailable } from "@/modules/clinic/services/availabilityService";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";
import { routing, type AppLocale } from "@/i18n/routing";

// Booking orchestration — the CRITICAL clinic flow, and the one that must carry
// unit tests (CONTRIBUTING.md §16). Availability rules live in
// `availabilityService`; cancellation lives in `cancellationService`. This file
// answers exactly one question: what happens when someone books.

/** What the caller needs to render a confirmation page and send the emails. */
export interface BookingConfirmation {
  appointment: Appointment;
  payment: BookingPayment;
  /** Notification address for the "you have a new booking" email. */
  practitionerEmail: string;
  practitionerName: string;
  locationName: string;
  locationAddress: string;
  /** IANA zone — the caller formats `startsAt` for display through this. */
  timezone: string;
}

/**
 * Book an appointment.
 *
 * Order matters: the slot is re-checked against live availability BEFORE
 * anything is written, then the appointment and its payment row are created in
 * one transaction. `assertSlotAvailable` also resolves the location, the
 * practitioner and their `PractitionerService` rows, so a request naming a
 * treatment the therapist does not offer never reaches the database.
 *
 * Price, duration and English name are snapshot from `serviceBase.ts` here and
 * never re-read, so a later catalog change cannot rewrite a past booking.
 *
 * `clientLocale` is the site language the booking was made in (server-derived,
 * never a form field); every later email about this appointment uses it.
 */
export async function bookAppointment(
  input: BookAppointmentInput,
  now: Date = new Date(),
  clientLocale: AppLocale = routing.defaultLocale
): Promise<BookingConfirmation> {
  const slot = await assertSlotAvailable(
    {
      locationId: input.locationId,
      practitionerId: input.practitionerId,
      serviceSlug: input.serviceSlug,
      startsAt: input.startsAt,
    },
    now
  );

  const snapshot = getServiceSnapshot(input.serviceSlug);

  // No pre-check on the slot key: the partial unique index excludes cancelled
  // rows, so the insert is free to proceed and a collision now means exactly one
  // thing — another live booking won the same start time between the
  // availability check above and this write. The repository turns that into
  // `SlotUnavailableError`.
  const appointment = await appointmentRepository.createAppointmentWithPayment(
    {
      locationId: input.locationId,
      practitionerId: input.practitionerId,
      serviceSlug: snapshot.serviceSlug,
      serviceNameEn: snapshot.serviceNameEn,
      durationMinutes: snapshot.durationMinutes,
      priceCents: snapshot.priceCents,
      currency: snapshot.currency,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      clientFirstName: input.clientFirstName,
      clientLastName: input.clientLastName,
      clientEmail: input.clientEmail,
      clientPhone: input.clientPhone,
      clientNotes: input.clientNotes ?? null,
      clientLocale,
    },
    { amountCents: snapshot.priceCents, currency: snapshot.currency }
  );

  return buildConfirmation(appointment);
}

/**
 * Assemble the confirmation payload for an existing appointment. Shared by the
 * booking path and by the public confirmation page, so a client refreshing that
 * page sees exactly what the email said.
 */
export async function buildConfirmation(appointment: Appointment): Promise<BookingConfirmation> {
  const [payment, practitioner, location] = await Promise.all([
    bookingPaymentRepository.findBookingPaymentByAppointment(appointment.id),
    practitionerRepository.findPractitionerById(appointment.practitionerId),
    locationRepository.findLocationById(appointment.locationId),
  ]);

  if (!payment) throw new NotFoundError("BookingPayment");
  if (!practitioner) throw new NotFoundError("Practitioner");
  if (!location) throw new NotFoundError("Location");

  return {
    appointment,
    payment,
    practitionerEmail: practitioner.email,
    practitionerName: `${practitioner.firstName} ${practitioner.lastName}`,
    locationName: location.name,
    locationAddress: `${location.addressLine1}, ${location.city} ${location.postalCode}`,
    timezone: location.timezone,
  };
}

/** Public confirmation page lookup. Codes are normalized by the validator. */
export async function getAppointmentByConfirmationCode(
  confirmationCode: string
): Promise<Appointment> {
  const appointment =
    await appointmentRepository.findAppointmentByConfirmationCode(confirmationCode);
  if (!appointment) throw new NotFoundError("Appointment");
  return appointment;
}

export async function getAppointment(id: string): Promise<Appointment> {
  const appointment = await appointmentRepository.findAppointmentById(id);
  if (!appointment) throw new NotFoundError("Appointment");
  return appointment;
}

/** Admin day sheet / calendar. Cancelled appointments are excluded by the repository. */
export async function listAppointments(range: AppointmentRangeInput): Promise<Appointment[]> {
  if (range.practitionerId) {
    return appointmentRepository.findAppointmentsByPractitionerInRange(
      range.practitionerId,
      range.from,
      range.to
    );
  }
  return appointmentRepository.findAppointmentsByLocationInRange(
    range.locationId,
    range.from,
    range.to
  );
}

/**
 * Admin status change — completed / no-show, or a cancellation made by phone.
 * Unlike the self-serve path this has no time cutoff: staff are allowed to
 * correct the record after the fact.
 */
export async function setAppointmentStatus(
  input: SetAppointmentStatusInput
): Promise<Appointment> {
  await getAppointment(input.appointmentId);
  return appointmentRepository.updateAppointmentStatus(input.appointmentId, input.status);
}
