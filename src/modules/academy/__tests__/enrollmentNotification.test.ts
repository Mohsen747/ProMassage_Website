import { describe, it, expect, vi, beforeEach } from "vitest";

// Enrollment confirmation: sent in the page language with the course name and
// an account link; never throws.

vi.mock("@/modules/academy/repositories/courseRepository", () => ({ findCourseById: vi.fn() }));
vi.mock("@/modules/marketing/services/emailService", () => ({ sendEnrollmentConfirmation: vi.fn() }));

import * as courseRepository from "@/modules/academy/repositories/courseRepository";
import * as emailService from "@/modules/marketing/services/emailService";
import type { Course } from "@/modules/academy/types/course";
import type { Enrollment } from "@/modules/academy/types/enrollment";
import { notifyEnrollmentCreated } from "@/modules/academy/services/enrollmentNotificationService";

const ENROLLMENT = { id: "enr_1", courseId: "course_1" } as Enrollment;
const STUDENT = { email: "student@example.test", firstName: "Ada" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.test");
});

describe("notifyEnrollmentCreated", () => {
  it("sends the confirmation with course name and localized account link", async () => {
    vi.mocked(courseRepository.findCourseById).mockResolvedValue({ name: "Swedish Massage Therapy" } as Course);
    vi.mocked(emailService.sendEnrollmentConfirmation).mockResolvedValue("sent");

    await expect(notifyEnrollmentCreated(ENROLLMENT, STUDENT, "fa")).resolves.toBe("sent");
    expect(emailService.sendEnrollmentConfirmation).toHaveBeenCalledWith({
      to: "student@example.test",
      locale: "fa",
      firstName: "Ada",
      courseName: "Swedish Massage Therapy",
      accountUrl: "https://site.test/fa/account/courses",
    });
  });

  it("returns 'failed' instead of throwing when the lookup fails", async () => {
    vi.mocked(courseRepository.findCourseById).mockRejectedValue(new Error("db down"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(notifyEnrollmentCreated(ENROLLMENT, STUDENT, "en")).resolves.toBe("failed");
    expect(emailService.sendEnrollmentConfirmation).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
