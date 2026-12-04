import { describe, it, expect } from "vitest";
import { practitionerFormSchema } from "@/modules/clinic/validators/practitionerSchema";
import { timeOffSchema, weeklyHoursSchema } from "@/modules/clinic/validators/scheduleSchema";
import {
  formatShift,
  minuteToTimeInput,
  timeInputToMinute,
} from "@/modules/clinic/components/admin/scheduleFormat";

// Validation and formatting for the therapist admin screens: the rules that
// keep a bad schedule from ever reaching the booking engine.

describe("weeklyHoursSchema", () => {
  it("accepts split shifts that touch", () => {
    const result = weeklyHoursSchema.safeParse({
      shifts: [
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 1, startMinute: 720, endMinute: 1020 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects overlapping shifts on the same day", () => {
    const result = weeklyHoursSchema.safeParse({
      shifts: [
        { weekday: 2, startMinute: 540, endMinute: 780 },
        { weekday: 2, startMinute: 720, endMinute: 1020 },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("allows the same hours on different days", () => {
    const result = weeklyHoursSchema.safeParse({
      shifts: [
        { weekday: 1, startMinute: 540, endMinute: 1020 },
        { weekday: 2, startMinute: 540, endMinute: 1020 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a shift that ends before it starts, or an invalid weekday", () => {
    expect(
      weeklyHoursSchema.safeParse({ shifts: [{ weekday: 1, startMinute: 600, endMinute: 540 }] }).success
    ).toBe(false);
    expect(
      weeklyHoursSchema.safeParse({ shifts: [{ weekday: 7, startMinute: 540, endMinute: 600 }] }).success
    ).toBe(false);
  });

  it("accepts an empty week (no regular hours)", () => {
    expect(weeklyHoursSchema.safeParse({ shifts: [] }).success).toBe(true);
  });
});

describe("timeOffSchema", () => {
  const base = { date: "2026-12-24", note: "" };

  it("accepts a whole day off", () => {
    const result = timeOffSchema.safeParse({ ...base, kind: "block", startMinute: null, endMinute: null });
    expect(result.success).toBe(true);
    expect(result.success && result.data.note).toBeNull();
  });

  it("rejects an extra shift without times", () => {
    expect(
      timeOffSchema.safeParse({ ...base, kind: "extra", startMinute: null, endMinute: null }).success
    ).toBe(false);
  });

  it("rejects a half-filled time range", () => {
    expect(
      timeOffSchema.safeParse({ ...base, kind: "block", startMinute: 540, endMinute: null }).success
    ).toBe(false);
  });

  it("rejects an impossible date", () => {
    expect(
      timeOffSchema.safeParse({ date: "2026-02-30", kind: "block", startMinute: null, endMinute: null }).success
    ).toBe(false);
  });
});

describe("practitionerFormSchema", () => {
  const valid = {
    firstName: "Test",
    lastName: "Therapist",
    email: "THERAPIST@Example.test",
    bio: "",
    bufferMinutes: "15",
    isActive: true,
    serviceSlugs: ["swedish-relaxation", "swedish-relaxation"],
  };

  it("normalizes email, empty bio and duplicate treatments", () => {
    const result = practitionerFormSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.email).toBe("therapist@example.test");
    expect(result.data.bio).toBeNull();
    expect(result.data.serviceSlugs).toEqual(["swedish-relaxation"]);
    expect(result.data.bufferMinutes).toBe(15);
  });

  it("requires at least one known treatment", () => {
    expect(practitionerFormSchema.safeParse({ ...valid, serviceSlugs: [] }).success).toBe(false);
    expect(practitionerFormSchema.safeParse({ ...valid, serviceSlugs: ["made-up"] }).success).toBe(false);
  });
});

describe("schedule time helpers", () => {
  it("round-trips minutes and HH:MM", () => {
    expect(minuteToTimeInput(540)).toBe("09:00");
    expect(timeInputToMinute("09:00")).toBe(540);
    expect(timeInputToMinute("24:00")).toBe(1440);
    expect(formatShift(540, 1020)).toBe("09:00–17:00");
  });

  it("rejects malformed times", () => {
    expect(timeInputToMinute("9:00")).toBeNull();
    expect(timeInputToMinute("12:60")).toBeNull();
    expect(timeInputToMinute("24:15")).toBeNull();
  });
});
