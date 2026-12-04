import { describe, it, expect, vi, beforeEach } from "vitest";

// Covers the ROOM CEILING rule only — `exceedsRoomCapacity` in
// availabilityService.ts. That function is private, and exporting it purely to
// test it would be a production change made for testing convenience. It does not
// need one: it is fully reachable through the exported `getBookableSlots`, and
// every input it depends on arrives from a repository, all of which are mocked
// here. Real `slotMath` and real `serviceCatalog` are used throughout.
//
// SCOPE: this file is not a test of availabilityService as a whole. Weekly-rule
// layering, `extra`/`block` exceptions, the lead-time window and the DST paths
// through slot generation remain uncovered.
//
// ── How the room rule is isolated from the buffer rule ──────────────────────
// The service asks for two separate appointment lists:
//   findAppointmentsByPractitionerInRange -> feeds `conflictsWithPractitioner`
//   findAppointmentsByLocationInRange     -> feeds `exceedsRoomCapacity`
// Every appointment below belongs to a DIFFERENT practitioner (prac_2), so the
// practitioner list stays empty and the room rule is the only thing that can
// exclude a slot. Any exclusion observed here is therefore attributable to it.

vi.mock("@/modules/clinic/repositories/locationRepository", () => ({
  findLocationById: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/practitionerRepository", () => ({
  findPractitionerById: vi.fn(),
  findLocationIdsByPractitioner: vi.fn(),
  findServiceSlugsByPractitioner: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/availabilityRepository", () => ({
  findAvailabilityRulesByPractitioner: vi.fn(),
  findAvailabilityExceptionsByPractitioner: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/appointmentRepository", () => ({
  findAppointmentsByPractitionerInRange: vi.fn(),
  findAppointmentsByLocationInRange: vi.fn(),
}));

import * as locationRepository from "@/modules/clinic/repositories/locationRepository";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import * as availabilityRepository from "@/modules/clinic/repositories/availabilityRepository";
import * as appointmentRepository from "@/modules/clinic/repositories/appointmentRepository";
import { getBookableSlots } from "@/modules/clinic/services/availabilityService";
import { weekdayOf } from "@/modules/clinic/services/slotMath";
import type { Appointment } from "@/modules/clinic/types/appointment";
import type { AvailabilityRule } from "@/modules/clinic/types/availability";
import type { Location } from "@/modules/clinic/types/location";
import type { Practitioner } from "@/modules/clinic/types/practitioner";

// ── Fixtures ────────────────────────────────────────────────────────────────
// Date: Friday 2026-08-14, America/Toronto. Chosen for being an ORDINARY day —
// no DST transition anywhere near it — so nothing here is entangled with the
// timezone edge cases covered in slotMath.test.ts. August is EDT (UTC-04:00),
// so local 09:00 === 13:00Z and local 17:00 === 21:00Z.
const DATE = "2026-08-14";
const CALENDAR_DATE = { year: 2026, month: 8, day: 14 };

// Far enough ahead that MIN_BOOKING_LEAD_MINUTES never trims the day.
const NOW = new Date("2026-08-13T00:00:00Z");

// The treatment booked is swedish-relaxation: 60 minutes, from the real catalog.
const SERVICE_SLUG = "swedish-relaxation" as const;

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

// bufferMinutes is deliberately LARGE (60). It must have no effect on the room
// rule; if the room ceiling ever started counting buffer-widened intervals, the
// "raw intervals" tests below would fail loudly.
const PRACTITIONER: Practitioner = {
  id: "prac_1",
  userId: null,
  firstName: "Nadia",
  lastName: "Rahimi",
  slug: "nadia-rahimi",
  bio: null,
  photoUrl: null,
  email: "nadia@promassages.ca",
  bufferMinutes: 60,
  isActive: true,
  createdAt: new Date("2026-07-01T00:00:00Z"),
  updatedAt: new Date("2026-07-01T00:00:00Z"),
};

/** One weekly rule: 09:00-17:00 local on the fixture's weekday. */
const WORKING_DAY: AvailabilityRule = {
  id: "rule_1",
  practitionerId: "prac_1",
  locationId: "loc_hymus",
  weekday: weekdayOf(CALENDAR_DATE),
  startMinute: 9 * 60,
  endMinute: 17 * 60,
  effectiveFrom: null,
  effectiveUntil: null,
  createdAt: new Date("2026-07-01T00:00:00Z"),
  updatedAt: new Date("2026-07-01T00:00:00Z"),
};

/** An appointment for ANOTHER practitioner, occupying a room at this location. */
function otherPractitionerAppointment(
  id: string,
  startIso: string,
  endIso: string
): Appointment {
  return {
    id,
    locationId: "loc_hymus",
    practitionerId: "prac_2",
    serviceSlug: SERVICE_SLUG,
    serviceNameEn: "Swedish Massage or Relaxation therapy",
    durationMinutes: 60,
    priceCents: 11_000,
    currency: "CAD",
    startsAt: new Date(startIso),
    endsAt: new Date(endIso),
    status: "confirmed",
    clientFirstName: "Other",
    clientLastName: "Client",
    clientEmail: "other@example.com",
    clientPhone: "514-555-0199",
    clientNotes: null,
    clientLocale: "en",
    confirmationCode: id.toUpperCase().padEnd(8, "X").slice(0, 8),
    cancellationToken: id.padEnd(64, "b").slice(0, 64),
    createdAt: new Date("2026-08-01T00:00:00Z"),
    updatedAt: new Date("2026-08-01T00:00:00Z"),
  };
}

/** Configure the location's room ceiling and which rooms are already in use. */
function primeDay(options: {
  treatmentRoomCount: number;
  locationAppointments?: Appointment[];
}): void {
  vi.mocked(locationRepository.findLocationById).mockResolvedValue({
    ...LOCATION,
    treatmentRoomCount: options.treatmentRoomCount,
  });
  vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(PRACTITIONER);
  vi.mocked(practitionerRepository.findLocationIdsByPractitioner).mockResolvedValue([
    "loc_hymus",
  ]);
  vi.mocked(practitionerRepository.findServiceSlugsByPractitioner).mockResolvedValue([
    SERVICE_SLUG,
  ]);
  vi.mocked(availabilityRepository.findAvailabilityRulesByPractitioner).mockResolvedValue([
    WORKING_DAY,
  ]);
  vi.mocked(availabilityRepository.findAvailabilityExceptionsByPractitioner).mockResolvedValue(
    []
  );
  // Empty on purpose — keeps the practitioner-buffer rule out of the way.
  vi.mocked(appointmentRepository.findAppointmentsByPractitionerInRange).mockResolvedValue([]);
  vi.mocked(appointmentRepository.findAppointmentsByLocationInRange).mockResolvedValue(
    options.locationAppointments ?? []
  );
}

async function bookableStartsUtc(): Promise<string[]> {
  const slots = await getBookableSlots(
    {
      locationId: "loc_hymus",
      practitionerId: "prac_1",
      serviceSlug: SERVICE_SLUG,
      date: DATE,
    },
    NOW
  );
  return slots.map((slot) => slot.startsAt.toISOString());
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("room ceiling — baseline (no appointments at the location)", () => {
  it("offers the full 09:00-17:00 day on the 15-minute grid", async () => {
    primeDay({ treatmentRoomCount: 1 });

    const starts = await bookableStartsUtc();

    // 09:00 EDT === 13:00Z; last 60-minute start is 16:00 EDT === 20:00Z.
    expect(starts[0]).toBe("2026-08-14T13:00:00.000Z");
    expect(starts[starts.length - 1]).toBe("2026-08-14T20:00:00.000Z");
    expect(starts).toHaveLength(29); // 13:00Z..20:00Z inclusive, every 15 min
  });
});

describe("room ceiling — one room, one room already in use", () => {
  // Another therapist treats a client 14:00Z-15:00Z (10:00-11:00 local).
  const occupied = [otherPractitionerAppointment("a1", "2026-08-14T14:00:00Z", "2026-08-14T15:00:00Z")];

  it("refuses every slot that overlaps the occupied hour", async () => {
    primeDay({ treatmentRoomCount: 1, locationAppointments: occupied });

    const starts = await bookableStartsUtc();

    // A 60-minute slot overlaps [14:00,15:00) when it starts after 13:00 and
    // before 15:00 — i.e. 13:15 through 14:45.
    for (const blocked of [
      "2026-08-14T13:15:00.000Z",
      "2026-08-14T13:30:00.000Z",
      "2026-08-14T13:45:00.000Z",
      "2026-08-14T14:00:00.000Z",
      "2026-08-14T14:15:00.000Z",
      "2026-08-14T14:30:00.000Z",
      "2026-08-14T14:45:00.000Z",
    ]) {
      expect(starts).not.toContain(blocked);
    }
  });

  it("still offers the slot that ends exactly when the occupied hour begins", async () => {
    // Half-open intervals: touching is not overlapping. The room frees at 14:00.
    primeDay({ treatmentRoomCount: 1, locationAppointments: occupied });

    expect(await bookableStartsUtc()).toContain("2026-08-14T13:00:00.000Z");
  });

  it("counts RAW treatment intervals, not buffer-widened ones", async () => {
    // The decisive assertion. The practitioner's bufferMinutes is 60, so if the
    // room ceiling widened the occupied interval by the buffer the way
    // `conflictsWithPractitioner` does, the room would read as busy until 16:00Z
    // and this slot would be gone. A buffer is a therapist's turnover time, not
    // an hour the room is unusable by anyone else.
    primeDay({ treatmentRoomCount: 1, locationAppointments: occupied });

    const starts = await bookableStartsUtc();
    expect(starts).toContain("2026-08-14T15:00:00.000Z");
    expect(starts).toContain("2026-08-14T15:15:00.000Z");
  });

  it("leaves the rest of the day intact", async () => {
    primeDay({ treatmentRoomCount: 1, locationAppointments: occupied });

    const starts = await bookableStartsUtc();
    expect(starts).toContain("2026-08-14T13:00:00.000Z");
    expect(starts).toContain("2026-08-14T20:00:00.000Z");
    expect(starts).toHaveLength(29 - 7); // the seven overlapping starts removed
  });
});

describe("room ceiling — the >= boundary", () => {
  const oneConcurrent = [
    otherPractitionerAppointment("a1", "2026-08-14T14:00:00Z", "2026-08-14T15:00:00Z"),
  ];
  const twoConcurrent = [
    otherPractitionerAppointment("a1", "2026-08-14T14:00:00Z", "2026-08-14T15:00:00Z"),
    otherPractitionerAppointment("a2", "2026-08-14T14:00:00Z", "2026-08-14T15:00:00Z"),
  ];

  it("two rooms, one in use: the overlapping slot is still offered", async () => {
    primeDay({ treatmentRoomCount: 2, locationAppointments: oneConcurrent });

    expect(await bookableStartsUtc()).toContain("2026-08-14T14:00:00.000Z");
  });

  it("two rooms, both in use: the overlapping slot is refused", async () => {
    // `concurrent >= treatmentRoomCount` — 2 >= 2 closes the room.
    primeDay({ treatmentRoomCount: 2, locationAppointments: twoConcurrent });

    expect(await bookableStartsUtc()).not.toContain("2026-08-14T14:00:00.000Z");
  });

  it("three rooms, two in use: the overlapping slot is offered", async () => {
    primeDay({ treatmentRoomCount: 3, locationAppointments: twoConcurrent });

    expect(await bookableStartsUtc()).toContain("2026-08-14T14:00:00.000Z");
  });

  it("counts only appointments that actually overlap the candidate slot", async () => {
    // Two appointments at the location, but at different times, so neither pushes
    // concurrency above one for any single slot.
    primeDay({
      treatmentRoomCount: 2,
      locationAppointments: [
        otherPractitionerAppointment("a1", "2026-08-14T14:00:00Z", "2026-08-14T15:00:00Z"),
        otherPractitionerAppointment("a2", "2026-08-14T18:00:00Z", "2026-08-14T19:00:00Z"),
      ],
    });

    const starts = await bookableStartsUtc();
    expect(starts).toContain("2026-08-14T14:00:00.000Z");
    expect(starts).toContain("2026-08-14T18:00:00.000Z");
    expect(starts).toHaveLength(29);
  });
});

describe("room ceiling — interaction with the practitioner buffer", () => {
  it("applies the buffer rule to the practitioner's OWN appointments and the room rule to the location's", async () => {
    // Same appointment in both lists, as it would really be if prac_1 were the
    // one treating: now the buffer DOES apply, and 15:00Z disappears because the
    // practitioner is unavailable until 16:00Z — even though the room is free.
    // This is the mirror image of the "raw intervals" test above and pins down
    // which rule owns which list.
    const own: Appointment = {
      ...otherPractitionerAppointment("a1", "2026-08-14T14:00:00Z", "2026-08-14T15:00:00Z"),
      practitionerId: "prac_1",
    };
    primeDay({ treatmentRoomCount: 5, locationAppointments: [own] });
    vi.mocked(appointmentRepository.findAppointmentsByPractitionerInRange).mockResolvedValue([
      own,
    ]);

    const starts = await bookableStartsUtc();

    expect(starts).not.toContain("2026-08-14T15:00:00.000Z"); // inside the 60-min buffer
    expect(starts).toContain("2026-08-14T16:00:00.000Z"); // buffer has elapsed
  });
});
