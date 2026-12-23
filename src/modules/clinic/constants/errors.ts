import { AppError } from "@/shared/errors/appError";

// Typed domain errors for the Clinic module, mirroring
// `modules/academy/constants/errors.ts`. Services throw these; server actions
// catch them and map to user-facing results (CONTRIBUTING.md §11). Extends the
// shared `AppError` so `runAction` recognizes them without importing this module.

export class ClinicError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = "ClinicError";
  }
}

export class NotFoundError extends ClinicError {
  constructor(entity: string) {
    super(`${entity} not found`, "NOT_FOUND");
  }
}

/**
 * The `@@unique([practitionerId, startsAt])` race guard fired — another booking
 * committed the same start time first. Note this catches identical start times
 * only; genuine overlap checking belongs to the availability service.
 */
export class SlotUnavailableError extends ClinicError {
  constructor() {
    super("That time slot was just taken", "SLOT_UNAVAILABLE");
  }
}

/**
 * The requested start time is not one the availability service would offer:
 * outside working hours, blocked, off the slot grid, or overlapping an existing
 * appointment. Distinct from `SlotUnavailableError`, which means the slot WAS
 * offered and another client committed first.
 */
export class SlotNotBookableError extends ClinicError {
  constructor(message = "That time is not available for booking") {
    super(message, "SLOT_NOT_BOOKABLE");
  }
}

/** The slot starts sooner than `MIN_BOOKING_LEAD_MINUTES` from now. */
export class BookingTooSoonError extends ClinicError {
  constructor(leadMinutes: number) {
    super(
      `Appointments must be booked at least ${leadMinutes} minutes in advance`,
      "BOOKING_TOO_SOON"
    );
  }
}

/** The practitioner does not offer this treatment (no `PractitionerService` row). */
export class ServiceNotOfferedError extends ClinicError {
  constructor(serviceSlug: string) {
    super(`This practitioner does not offer "${serviceSlug}"`, "SERVICE_NOT_OFFERED");
  }
}

/** Self-serve cancellation closed — inside the cutoff, or already past/cancelled. */
export class CancellationClosedError extends ClinicError {
  constructor(message: string) {
    super(message, "CANCELLATION_CLOSED");
  }
}

/** A precondition on existing data failed (mirrors the Academy error of the same name). */
export class InvalidStateError extends ClinicError {
  constructor(message: string) {
    super(message, "INVALID_STATE");
  }
}

/** On-site booking is switched off (config/booking.ts); clients book on JaneApp. */
export class OnlineBookingDisabledError extends ClinicError {
  constructor() {
    super("Online booking for Pointe-Claire is not available right now.", "BOOKING_DISABLED");
  }
}
