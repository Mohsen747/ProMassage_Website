import { describe, it, expect, vi, beforeEach } from "vitest";

// Integration tests for the therapist admin server actions (CONTRIBUTING §16):
// auth guard → Zod validation → service. The service and auth are mocked.

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/modules/clinic/services/practitionerAdminService", () => ({
  createPractitioner: vi.fn(),
  updatePractitioner: vi.fn(),
  setWeeklyHours: vi.fn(),
  addTimeOff: vi.fn(),
  removeTimeOff: vi.fn(),
}));

import { requireRole } from "@/shared/auth/session";
import * as practitionerAdminService from "@/modules/clinic/services/practitionerAdminService";
import { NotFoundError } from "@/modules/clinic/constants/errors";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import {
  addTimeOffAction,
  createPractitionerAction,
  removeTimeOffAction,
  setWeeklyHoursAction,
  updatePractitionerAction,
} from "@/modules/clinic/server/actions/practitionerAdminActions";

const VALID_ID = "cjld2cjxh0000qzrmn831i7rn";
const FORM = {
  firstName: "Test",
  lastName: "Therapist",
  email: "therapist@example.test",
  bio: "",
  bufferMinutes: "15",
  isActive: true,
  serviceSlugs: ["swedish-relaxation"],
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("auth guard", () => {
  it("rejects before touching the service when the caller is not an admin", async () => {
    vi.mocked(requireRole).mockRejectedValue(new Error("Insufficient permissions"));
    await expect(createPractitionerAction(FORM)).rejects.toThrow("Insufficient permissions");
    expect(practitionerAdminService.createPractitioner).not.toHaveBeenCalled();
  });
});

describe("createPractitionerAction", () => {
  it("creates a therapist from a valid form", async () => {
    vi.mocked(practitionerAdminService.createPractitioner).mockResolvedValue({
      id: VALID_ID,
    } as Practitioner);
    const result = await createPractitionerAction(FORM);
    expect(result).toEqual({ ok: true, data: { id: VALID_ID } });
    expect(requireRole).toHaveBeenCalledWith("admin");
  });

  it("returns per-field errors for an invalid form", async () => {
    const result = await createPractitionerAction({ ...FORM, email: "nope", serviceSlugs: [] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(result.fieldErrors ?? {})).toEqual(
      expect.arrayContaining(["email", "serviceSlugs"])
    );
  });
});

describe("updatePractitionerAction", () => {
  it("rejects a malformed therapist id", async () => {
    const result = await updatePractitionerAction("not-an-id", FORM);
    expect(result.ok).toBe(false);
    expect(practitionerAdminService.updatePractitioner).not.toHaveBeenCalled();
  });

  it("maps a missing therapist to a NOT_FOUND result", async () => {
    vi.mocked(practitionerAdminService.updatePractitioner).mockRejectedValue(
      new NotFoundError("Practitioner")
    );
    const result = await updatePractitionerAction(VALID_ID, FORM);
    expect(result).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});

describe("setWeeklyHoursAction", () => {
  it("saves a valid week and reports the shift count", async () => {
    vi.mocked(practitionerAdminService.setWeeklyHours).mockResolvedValue([
      {} as never,
      {} as never,
    ]);
    const result = await setWeeklyHoursAction(VALID_ID, {
      shifts: [
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 1, startMinute: 780, endMinute: 1020 },
      ],
    });
    expect(result).toEqual({ ok: true, data: { shiftCount: 2 } });
  });

  it("refuses overlapping shifts without calling the service", async () => {
    const result = await setWeeklyHoursAction(VALID_ID, {
      shifts: [
        { weekday: 1, startMinute: 540, endMinute: 800 },
        { weekday: 1, startMinute: 780, endMinute: 1020 },
      ],
    });
    expect(result.ok).toBe(false);
    expect(practitionerAdminService.setWeeklyHours).not.toHaveBeenCalled();
  });
});

describe("time off actions", () => {
  it("adds a whole day off", async () => {
    vi.mocked(practitionerAdminService.addTimeOff).mockResolvedValue({ id: "exc_1" } as never);
    const result = await addTimeOffAction(VALID_ID, {
      date: "2026-12-24",
      kind: "block",
      startMinute: null,
      endMinute: null,
      note: "",
    });
    expect(result).toEqual({ ok: true, data: { id: "exc_1" } });
  });

  it("validates both ids on removal", async () => {
    const result = await removeTimeOffAction(VALID_ID, "bad");
    expect(result.ok).toBe(false);
    expect(practitionerAdminService.removeTimeOff).not.toHaveBeenCalled();
  });
});
