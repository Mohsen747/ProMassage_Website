import { describe, it, expect, vi, beforeEach } from "vitest";

// Unit tests for therapist / schedule admin. Repositories and the directory
// service are mocked at the module boundary: no database.

vi.mock("@/modules/clinic/repositories/practitionerRepository", () => ({
  findPractitionerById: vi.fn(),
  findPractitionerBySlug: vi.fn(),
  findAllPractitioners: vi.fn(),
  createPractitioner: vi.fn(),
  updatePractitioner: vi.fn(),
}));
vi.mock("@/modules/clinic/repositories/availabilityRepository", () => ({
  findAvailabilityRulesByPractitioner: vi.fn(),
  findUpcomingExceptionsByPractitioner: vi.fn(),
  replaceOpenEndedRules: vi.fn(),
  createAvailabilityException: vi.fn(),
  findAvailabilityExceptionById: vi.fn(),
  deleteAvailabilityException: vi.fn(),
}));
vi.mock("@/modules/clinic/services/clinicDirectoryService", () => ({
  getHymusLocation: vi.fn(),
  getPractitionerServiceSlugs: vi.fn(),
}));

import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import * as availabilityRepository from "@/modules/clinic/repositories/availabilityRepository";
import {
  getHymusLocation,
  getPractitionerServiceSlugs,
} from "@/modules/clinic/services/clinicDirectoryService";
import { NotFoundError } from "@/modules/clinic/constants/errors";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import type { AvailabilityException } from "@/modules/clinic/types/availability";
import type { Location } from "@/modules/clinic/types/location";
import {
  addTimeOff,
  allocateUniqueSlug,
  createPractitioner,
  getBookingReadiness,
  listCatalogServiceOptions,
  listPractitionersForAdmin,
  removeTimeOff,
  setWeeklyHours,
  slugifyName,
  updatePractitioner,
} from "@/modules/clinic/services/practitionerAdminService";

const LOCATION = { id: "loc_hymus", slug: "hymus", timezone: "America/Toronto" } as Location;

const PRACTITIONER: Practitioner = {
  id: "prac_1",
  userId: null,
  firstName: "Test",
  lastName: "Therapist",
  slug: "test-therapist",
  bio: null,
  photoUrl: null,
  email: "therapist@example.test",
  bufferMinutes: 15,
  isActive: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const FORM = {
  firstName: "Hélène",
  lastName: "O'Brien",
  email: "therapist@example.test",
  bio: null,
  bufferMinutes: 15,
  isActive: true,
  serviceSlugs: ["swedish-relaxation" as const],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getHymusLocation).mockResolvedValue(LOCATION);
});

describe("slugifyName", () => {
  it("strips accents and punctuation", () => {
    expect(slugifyName("Hélène", "O'Brien")).toBe("helene-o-brien");
  });
  it("falls back when nothing URL-safe remains", () => {
    expect(slugifyName("مریم", "رستمی")).toBe("therapist");
  });
});

describe("allocateUniqueSlug", () => {
  it("returns the base when free", async () => {
    expect(await allocateUniqueSlug("jane-doe", async () => false)).toBe("jane-doe");
  });
  it("adds the first free numeric suffix", async () => {
    const taken = new Set(["jane-doe", "jane-doe-2"]);
    expect(await allocateUniqueSlug("jane-doe", async (slug) => taken.has(slug))).toBe("jane-doe-3");
  });
});

describe("getBookingReadiness", () => {
  it("reports the first missing requirement", () => {
    expect(getBookingReadiness({ isActive: false }, 0, 0)).toBe("inactive");
    expect(getBookingReadiness({ isActive: true }, 0, 3)).toBe("no_services");
    expect(getBookingReadiness({ isActive: true }, 2, 0)).toBe("no_hours");
    expect(getBookingReadiness({ isActive: true }, 2, 3)).toBe("bookable");
  });
});

describe("listCatalogServiceOptions", () => {
  it("offers every catalog treatment with its duration", () => {
    const options = listCatalogServiceOptions();
    expect(options.length).toBeGreaterThan(0);
    expect(options.every((option) => /\(\d+ min\)$/.test(option.label))).toBe(true);
  });
});

describe("listPractitionersForAdmin", () => {
  it("summarizes readiness from services and Hymus rules", async () => {
    vi.mocked(practitionerRepository.findAllPractitioners).mockResolvedValue([PRACTITIONER]);
    vi.mocked(getPractitionerServiceSlugs).mockResolvedValue(["swedish-relaxation"]);
    vi.mocked(availabilityRepository.findAvailabilityRulesByPractitioner).mockResolvedValue([]);

    const [summary] = await listPractitionersForAdmin();

    expect(summary.readiness).toBe("no_hours");
    expect(availabilityRepository.findAvailabilityRulesByPractitioner).toHaveBeenCalledWith(
      "prac_1",
      { locationId: "loc_hymus" }
    );
  });
});

describe("createPractitioner", () => {
  it("assigns Hymus and a unique slug", async () => {
    vi.mocked(practitionerRepository.findPractitionerBySlug).mockImplementation(async (slug) =>
      slug === "helene-o-brien" ? PRACTITIONER : null
    );
    vi.mocked(practitionerRepository.createPractitioner).mockResolvedValue(PRACTITIONER);

    await createPractitioner(FORM);

    expect(practitionerRepository.createPractitioner).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "helene-o-brien-2", email: FORM.email }),
      ["loc_hymus"],
      ["swedish-relaxation"]
    );
  });
});

describe("updatePractitioner", () => {
  it("throws NotFoundError for an unknown therapist", async () => {
    vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(null);
    await expect(updatePractitioner("missing", FORM)).rejects.toBeInstanceOf(NotFoundError);
    expect(practitionerRepository.updatePractitioner).not.toHaveBeenCalled();
  });
});

describe("setWeeklyHours", () => {
  it("replaces the open-ended rules at Hymus", async () => {
    vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(PRACTITIONER);
    vi.mocked(availabilityRepository.replaceOpenEndedRules).mockResolvedValue([]);
    const shifts = [{ weekday: 1, startMinute: 540, endMinute: 1020 }];

    await setWeeklyHours("prac_1", { shifts });

    expect(availabilityRepository.replaceOpenEndedRules).toHaveBeenCalledWith(
      "prac_1",
      "loc_hymus",
      shifts
    );
  });
});

describe("addTimeOff", () => {
  it("stores the calendar date as UTC midnight, like the booking engine reads it", async () => {
    vi.mocked(practitionerRepository.findPractitionerById).mockResolvedValue(PRACTITIONER);
    vi.mocked(availabilityRepository.createAvailabilityException).mockResolvedValue(
      {} as AvailabilityException
    );

    await addTimeOff("prac_1", {
      date: "2026-12-24",
      kind: "block",
      startMinute: null,
      endMinute: null,
      note: null,
    });

    expect(availabilityRepository.createAvailabilityException).toHaveBeenCalledWith(
      expect.objectContaining({ date: new Date("2026-12-24T00:00:00.000Z"), kind: "block" })
    );
  });
});

describe("removeTimeOff", () => {
  it("refuses an entry that belongs to another therapist", async () => {
    vi.mocked(availabilityRepository.findAvailabilityExceptionById).mockResolvedValue({
      practitionerId: "someone_else",
    } as AvailabilityException);

    await expect(removeTimeOff("prac_1", "exc_1")).rejects.toBeInstanceOf(NotFoundError);
    expect(availabilityRepository.deleteAvailabilityException).not.toHaveBeenCalled();
  });

  it("deletes the therapist's own entry", async () => {
    vi.mocked(availabilityRepository.findAvailabilityExceptionById).mockResolvedValue({
      practitionerId: "prac_1",
    } as AvailabilityException);

    await removeTimeOff("prac_1", "exc_1");

    expect(availabilityRepository.deleteAvailabilityException).toHaveBeenCalledWith("exc_1");
  });
});
