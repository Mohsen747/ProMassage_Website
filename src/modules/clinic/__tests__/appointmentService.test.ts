import { describe, it, expect, vi, beforeEach } from "vitest";

// Unit tests for the booking orchestrator — the CRITICAL clinic flow and the one
// CONTRIBUTING.md §16 names explicitly. Everything below the service is mocked at
// the module boundary: no database, no Prisma client, no real availability pass.
//
// What is deliberately NOT tested here (out of scope for this pass):
//   - `availabilityService` itself — slot generation, buffers, the room ceiling.
//     Only its contract is stubbed: resolve to a BookableSlot, or throw.
//   - The repositories' own behaviour, including the P2002 -> SlotUnavailableError
//     translation. This file asserts the service PROPAGATES that error unchanged.

vi.mock("@/modules/clinic/repositories/appointmentRepository", () => ({
  createAppointmentWithPayment: vi.fn(),
  findAppointmentById: vi.fn(),
  findAppointmentByConfirmationCode: vi.fn(),
  findAppointmentsByPractitionerInRange: vi.fn(),
  findAppointmentsByLocationInRange: vi.fn(),
  updateAppointmentStatus: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/bookingPaymentRepository", () => ({
  findBookingPaymentByAppointment: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/locationRepository", () => ({
  findLocationById: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/practitionerRepository", () => ({
  findPractitionerById: vi.fn(),
}));
vi.mock("@/modules/clinic/services/availabilityService", () => ({
  assertSlotAvailable: vi.fn(),
}));
vi.mock("@/modules/clinic/services/serviceCatalog", () => ({
  getServiceSnapshot: vi.fn(),
}));

import * as appointmentRepository from "@/modules/clinic/repositories/appointmentRepository";
import * as bookingPaymentRepository from "@/modules/clinic/repositories/bookingPaymentRepository";
import * as locationRepository from "@/modules/clinic/repositories/locationRepository";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import { assertSlotAvailable } from "@/modules/clinic/services/availabilityService";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";
import {
  BookingTooSoonError,
  NotFoundError,
  ServiceNotOfferedError,
  SlotNotBookableError,
  SlotUnavailableError,
} from "@/modules/clinic/constants/errors";
import type { Appointment } from "@/modules/clinic/types/appointment";
import type { BookingPayment } from "@/modules/clinic/types/bookingPayment";
import type { Location } from "@/modules/clinic/types/location";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import type { BookAppointmentInput } from "@/modules/clinic/validators/appointmentSchema";
import {
  bookAppointment,
  buildConfirmation,
  getAppointment,
  getAppointmentByConfirmationCode,
  listAppointments,
  setAppointmentStatus,
} from "@/modules/clinic/services/appointmentService";

// ── Fixtures ────────────────────────────────────────────────────────────────
// The snapshot price here is DELIBERATELY not the catalog price. swedish-relaxation
// is "$110.00" / "60min" in src/data/serviceBase.ts, i.e. 11000 cents. The stub
// below returns 99900 cents / 75 minutes / a made-up name, so if the service ever
// stopped using the snapshot and live-read the catalog instead, every assertion
// on what reached the repository would fail loudly instead of silently agreeing.
const SNAPSHOT = {
  serviceSlug: "swedish-relaxation" as const,
  serviceNameEn: "Snapshot Name (not the catalog title)",
  durationMinutes: 75,
  priceCents: 99_900,
  currency: "CAD",
};

const SLOT_STARTS_AT = new Date("2026-08-14T14:00:00Z");
const SLOT_ENDS_AT = new Date("2026-08-14T15:15:00Z");

const BOOKABLE_SLOT = {
  startsAt: SLOT_STARTS_AT,
  endsAt: SLOT_ENDS_AT,
  startMinute: 600,
};

const INPUT: BookAppointmentInput = {
  locationId: "loc_hymus",
  practitionerId: "prac_1",
  serviceSlug: "swedish-relaxation",
  startsAt: SLOT_STARTS_AT,
  clientFirstName: "Ada",
  clientLastName: "Lovelace",
  clientEmail: "ada@example.com",
  clientPhone: "514-555-0100",
  clientNotes: "Prefers firm pressure",
};

const APPOINTMENT: Appointment = {
  id: "appt_1",
  locationId: "loc_hymus",
  practitionerId: "prac_1",
  serviceSlug: "swedish-relaxation",
  serviceNameEn: SNAPSHOT.serviceNameEn,
  durationMinutes: SNAPSHOT.durationMinutes,
  priceCents: SNAPSHOT.priceCents,
  currency: "CAD",
  startsAt: SLOT_STARTS_AT,
  endsAt: SLOT_ENDS_AT,
  status: "confirmed",
  clientFirstName: "Ada",
  clientLastName: "Lovelace",
  clientEmail: "ada@example.com",
  clientPhone: "514-555-0100",
  clientNotes: "Prefers firm pressure",
  clientLocale: "en",
  confirmationCode: "H7K2M9PQ",
  cancellationToken: "a".repeat(64),
  createdAt: new Date("2026-08-01T00:00:00Z"),
  updatedAt: new Date("2026-08-01T00:00:00Z"),
};

const PAYMENT: BookingPayment = {
  id: "pay_1",
  appointmentId: "appt_1",
  amountCents: SNAPSHOT.priceCents,
  currency: "CAD",
  status: "pending",
  provider: "manual",
  providerRef: null,
  paidAt: null,
  collectedByUserId: null,
  methodNote: null,
  createdAt: new Date("2026-08-01T00:00:00Z"),
  updatedAt: new Date("2026-08-01T00:00:00Z"),
};

const PRACTITIONER: Practitioner = {
  id: "prac_1",
  userId: null,
  firstName: "Nadia",
  lastName: "Rahimi",
  slug: "nadia-rahimi",
  bio: null,
  photoUrl: null,
  email: "nadia@promassages.ca",
  bufferMinutes: 15,
  isActive: true,
  createdAt: new Date("2026-07-01T00:00:00Z"),
  updatedAt: new Date("2026-07-01T00:00:00Z"),
};

const LOCATION: Location = {
  id: "loc_hymus",
  slug: "hymus",
  name: "ProMassage Hymus",
  addressLine1: "3400 Boulevard des Sources",
  city: "Pointe-Claire",
  postalCode: "H9B 1Z9",
  timezone: "America/Toronto",
  treatmentRoomCount: 1,
  isActive: true,
  createdAt: new Date("2026-07-01T00:00:00Z"),
  updatedAt: new Date("2026-07-01T00:00:00Z"),
};

/** Wire the happy path; individual tests override the one call they care about. */
function primeHappyPath(): void {
  vi.mocked(assertSlotAvailable).mockResolvedValue(BOOKABLE_SLOT);
  vi.mocked(getServiceSnapshot).mockReturnValue(SNAPSHOT);
  vi.mocked(appointmentRepository.createAppointmentWithPayment).mockResolvedValue(APPOINTMENT);
  vi.mocked(bookingPaymentRepository.findBookingPaymentByAppointment).mockResolvedValue(PAYMENT);
  vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(PRACTITIONER);
  vi.mocked(locationRepository.findLocationById).mockResolvedValue(LOCATION);
}

beforeEach(() => {
  vi.clearAllMocks();
  primeHappyPath();
});

describe("bookAppointment — happy path", () => {
  it("checks availability BEFORE writing anything", async () => {
    await bookAppointment(INPUT);

    const checkOrder = vi.mocked(assertSlotAvailable).mock.invocationCallOrder[0];
    const writeOrder = vi.mocked(appointmentRepository.createAppointmentWithPayment).mock
      .invocationCallOrder[0];
    expect(checkOrder).toBeLessThan(writeOrder);
  });

  it("passes the requested triple and the caller's clock to assertSlotAvailable", async () => {
    const now = new Date("2026-08-14T09:00:00Z");
    await bookAppointment(INPUT, now);

    expect(assertSlotAvailable).toHaveBeenCalledWith(
      {
        locationId: "loc_hymus",
        practitionerId: "prac_1",
        serviceSlug: "swedish-relaxation",
        startsAt: SLOT_STARTS_AT,
      },
      now
    );
  });

  it("writes the SNAPSHOT price, duration and English name — never a live catalog read", async () => {
    await bookAppointment(INPUT);

    const [data] = vi.mocked(appointmentRepository.createAppointmentWithPayment).mock.calls[0];
    expect(data).toMatchObject({
      serviceSlug: "swedish-relaxation",
      serviceNameEn: "Snapshot Name (not the catalog title)",
      durationMinutes: 75,
      priceCents: 99_900,
      currency: "CAD",
    });
    // The real catalog value for this slug is 11000 cents / 60 min. Seeing either
    // would mean the snapshot was bypassed.
    expect(data.priceCents).not.toBe(11_000);
    expect(data.durationMinutes).not.toBe(60);
  });

  it("bills the payment row the same cents as the appointment snapshot", async () => {
    await bookAppointment(INPUT);

    const [, payment] = vi.mocked(appointmentRepository.createAppointmentWithPayment).mock.calls[0];
    expect(payment).toEqual({ amountCents: 99_900, currency: "CAD" });
  });

  it("stores the instants returned by availability, not the raw client input", async () => {
    // The service must trust the resolved slot: `endsAt` only exists there.
    await bookAppointment(INPUT);

    const [data] = vi.mocked(appointmentRepository.createAppointmentWithPayment).mock.calls[0];
    expect(data.startsAt).toBe(SLOT_STARTS_AT);
    expect(data.endsAt).toBe(SLOT_ENDS_AT);
  });

  it("carries the client's details through and normalizes absent notes to null", async () => {
    const { clientNotes: _omitted, ...withoutNotes } = INPUT;
    await bookAppointment(withoutNotes as BookAppointmentInput);

    const [data] = vi.mocked(appointmentRepository.createAppointmentWithPayment).mock.calls[0];
    expect(data).toMatchObject({
      clientFirstName: "Ada",
      clientLastName: "Lovelace",
      clientEmail: "ada@example.com",
      clientPhone: "514-555-0100",
      clientNotes: null,
    });
  });

  it("creates the appointment and its payment in ONE repository call", async () => {
    // An appointment without a BookingPayment is invisible to reconciliation —
    // the client would be treated and never billed.
    await bookAppointment(INPUT);

    expect(appointmentRepository.createAppointmentWithPayment).toHaveBeenCalledTimes(1);
  });

  it("returns the assembled confirmation payload", async () => {
    const result = await bookAppointment(INPUT);

    expect(result).toEqual({
      appointment: APPOINTMENT,
      payment: PAYMENT,
      practitionerEmail: "nadia@promassages.ca",
      practitionerName: "Nadia Rahimi",
      locationName: "ProMassage Hymus",
      locationAddress: "3400 Boulevard des Sources, Pointe-Claire H9B 1Z9",
      timezone: "America/Toronto",
    });
  });
});

describe("bookAppointment — failure paths", () => {
  it("surfaces SlotUnavailableError from the repository, not a raw Prisma error", async () => {
    // The repository translates P2002 on the partial live-slot index; the service
    // must let that through untouched.
    vi.mocked(appointmentRepository.createAppointmentWithPayment).mockRejectedValue(
      new SlotUnavailableError()
    );

    await expect(bookAppointment(INPUT)).rejects.toBeInstanceOf(SlotUnavailableError);
    await expect(bookAppointment(INPUT)).rejects.toThrow("That time slot was just taken");
  });

  it("propagates SlotNotBookableError without reinterpreting it", async () => {
    // Distinct from SlotUnavailableError: this slot was never on offer.
    vi.mocked(assertSlotAvailable).mockRejectedValue(new SlotNotBookableError());

    await expect(bookAppointment(INPUT)).rejects.toBeInstanceOf(SlotNotBookableError);
  });

  it("does not write when the slot is not bookable", async () => {
    vi.mocked(assertSlotAvailable).mockRejectedValue(new SlotNotBookableError());

    await expect(bookAppointment(INPUT)).rejects.toThrow();
    expect(appointmentRepository.createAppointmentWithPayment).not.toHaveBeenCalled();
  });

  it("propagates BookingTooSoonError from the lead-time rule", async () => {
    vi.mocked(assertSlotAvailable).mockRejectedValue(new BookingTooSoonError(120));

    await expect(bookAppointment(INPUT)).rejects.toBeInstanceOf(BookingTooSoonError);
    expect(appointmentRepository.createAppointmentWithPayment).not.toHaveBeenCalled();
  });

  it("propagates ServiceNotOfferedError — the practitioner check happens upstream", async () => {
    // `assertSlotAvailable` resolves the PractitionerService rows, which is why
    // this service has no check of its own.
    vi.mocked(assertSlotAvailable).mockRejectedValue(
      new ServiceNotOfferedError("swedish-relaxation")
    );

    await expect(bookAppointment(INPUT)).rejects.toBeInstanceOf(ServiceNotOfferedError);
    expect(appointmentRepository.createAppointmentWithPayment).not.toHaveBeenCalled();
  });

  it("does not consult the catalog when availability already rejected the slot", async () => {
    vi.mocked(assertSlotAvailable).mockRejectedValue(new SlotNotBookableError());

    await expect(bookAppointment(INPUT)).rejects.toThrow();
    expect(getServiceSnapshot).not.toHaveBeenCalled();
  });
});

describe("buildConfirmation — missing related rows", () => {
  it("throws NotFoundError naming BookingPayment when the payment row is missing", async () => {
    vi.mocked(bookingPaymentRepository.findBookingPaymentByAppointment).mockResolvedValue(null);

    await expect(buildConfirmation(APPOINTMENT)).rejects.toBeInstanceOf(NotFoundError);
    await expect(buildConfirmation(APPOINTMENT)).rejects.toThrow("BookingPayment not found");
  });

  it("throws NotFoundError naming Practitioner when the practitioner is missing", async () => {
    vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(null);

    await expect(buildConfirmation(APPOINTMENT)).rejects.toThrow("Practitioner not found");
  });

  it("throws NotFoundError naming Location when the location is missing", async () => {
    vi.mocked(locationRepository.findLocationById).mockResolvedValue(null);

    await expect(buildConfirmation(APPOINTMENT)).rejects.toThrow("Location not found");
  });

  it("reports the payment first when several rows are missing at once", async () => {
    // Fixes the order of the three guards so the message cannot drift silently.
    vi.mocked(bookingPaymentRepository.findBookingPaymentByAppointment).mockResolvedValue(null);
    vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(null);
    vi.mocked(locationRepository.findLocationById).mockResolvedValue(null);

    await expect(buildConfirmation(APPOINTMENT)).rejects.toThrow("BookingPayment not found");
  });

  it("looks the three rows up by the appointment's own foreign keys", async () => {
    await buildConfirmation(APPOINTMENT);

    expect(bookingPaymentRepository.findBookingPaymentByAppointment).toHaveBeenCalledWith("appt_1");
    expect(practitionerRepository.findPractitionerById).toHaveBeenCalledWith("prac_1");
    expect(locationRepository.findLocationById).toHaveBeenCalledWith("loc_hymus");
  });
});

describe("getAppointment / getAppointmentByConfirmationCode", () => {
  it("returns the appointment when it exists", async () => {
    vi.mocked(appointmentRepository.findAppointmentById).mockResolvedValue(APPOINTMENT);

    await expect(getAppointment("appt_1")).resolves.toEqual(APPOINTMENT);
  });

  it("throws NotFoundError for an unknown id", async () => {
    vi.mocked(appointmentRepository.findAppointmentById).mockResolvedValue(null);

    await expect(getAppointment("nope")).rejects.toThrow("Appointment not found");
  });

  it("looks up by confirmation code and throws NotFoundError when absent", async () => {
    vi.mocked(appointmentRepository.findAppointmentByConfirmationCode).mockResolvedValue(
      APPOINTMENT
    );
    await expect(getAppointmentByConfirmationCode("H7K2M9PQ")).resolves.toEqual(APPOINTMENT);
    expect(appointmentRepository.findAppointmentByConfirmationCode).toHaveBeenCalledWith(
      "H7K2M9PQ"
    );

    vi.mocked(appointmentRepository.findAppointmentByConfirmationCode).mockResolvedValue(null);
    await expect(getAppointmentByConfirmationCode("BADCODE1")).rejects.toThrow(
      "Appointment not found"
    );
  });
});

describe("listAppointments — repository branch", () => {
  const from = new Date("2026-08-01T00:00:00Z");
  const to = new Date("2026-08-31T00:00:00Z");

  it("uses the practitioner-scoped query when practitionerId is present", async () => {
    vi.mocked(appointmentRepository.findAppointmentsByPractitionerInRange).mockResolvedValue([
      APPOINTMENT,
    ]);

    await listAppointments({ locationId: "loc_hymus", practitionerId: "prac_1", from, to });

    expect(appointmentRepository.findAppointmentsByPractitionerInRange).toHaveBeenCalledWith(
      "prac_1",
      from,
      to
    );
    expect(appointmentRepository.findAppointmentsByLocationInRange).not.toHaveBeenCalled();
  });

  it("uses the location-scoped query when practitionerId is absent", async () => {
    vi.mocked(appointmentRepository.findAppointmentsByLocationInRange).mockResolvedValue([
      APPOINTMENT,
    ]);

    await listAppointments({ locationId: "loc_hymus", from, to });

    expect(appointmentRepository.findAppointmentsByLocationInRange).toHaveBeenCalledWith(
      "loc_hymus",
      from,
      to
    );
    expect(appointmentRepository.findAppointmentsByPractitionerInRange).not.toHaveBeenCalled();
  });

  it("falls back to the location query when practitionerId is explicitly undefined", async () => {
    vi.mocked(appointmentRepository.findAppointmentsByLocationInRange).mockResolvedValue([]);

    await listAppointments({
      locationId: "loc_hymus",
      practitionerId: undefined,
      from,
      to,
    });

    expect(appointmentRepository.findAppointmentsByLocationInRange).toHaveBeenCalledOnce();
  });
});

describe("setAppointmentStatus", () => {
  it("reads the appointment BEFORE attempting the write", async () => {
    vi.mocked(appointmentRepository.findAppointmentById).mockResolvedValue(APPOINTMENT);
    vi.mocked(appointmentRepository.updateAppointmentStatus).mockResolvedValue({
      ...APPOINTMENT,
      status: "completed",
    });

    await setAppointmentStatus({ appointmentId: "appt_1", status: "completed" });

    const readOrder = vi.mocked(appointmentRepository.findAppointmentById).mock
      .invocationCallOrder[0];
    const writeOrder = vi.mocked(appointmentRepository.updateAppointmentStatus).mock
      .invocationCallOrder[0];
    expect(readOrder).toBeLessThan(writeOrder);
  });

  it("throws NotFoundError and never writes when the appointment is missing", async () => {
    vi.mocked(appointmentRepository.findAppointmentById).mockResolvedValue(null);

    await expect(
      setAppointmentStatus({ appointmentId: "ghost", status: "cancelled" })
    ).rejects.toThrow("Appointment not found");
    expect(appointmentRepository.updateAppointmentStatus).not.toHaveBeenCalled();
  });

  it("returns the updated row and applies no cancellation cutoff (admin path)", async () => {
    // Deliberately unlike the self-serve path in `cancellationService`: staff may
    // correct the record after the fact, including for a past appointment.
    const pastAppointment = { ...APPOINTMENT, startsAt: new Date("2020-01-01T10:00:00Z") };
    vi.mocked(appointmentRepository.findAppointmentById).mockResolvedValue(pastAppointment);
    vi.mocked(appointmentRepository.updateAppointmentStatus).mockResolvedValue({
      ...pastAppointment,
      status: "no_show",
    });

    const result = await setAppointmentStatus({ appointmentId: "appt_1", status: "no_show" });

    expect(result.status).toBe("no_show");
    expect(appointmentRepository.updateAppointmentStatus).toHaveBeenCalledWith(
      "appt_1",
      "no_show"
    );
  });
});
