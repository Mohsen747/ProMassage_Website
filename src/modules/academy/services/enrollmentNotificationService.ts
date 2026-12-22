import type { Enrollment } from "@/modules/academy/types/enrollment";
import * as courseRepository from "@/modules/academy/repositories/courseRepository";
import * as emailService from "@/modules/marketing/services/emailService";
import { toEmailLocale, type EmailDeliveryOutcome } from "@/modules/marketing/types/email";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";

// Enrollment confirmation email, sent after the enrollment row is committed.
// Best-effort: never throws, so a mail problem can't fail a successful
// enrollment. The email shows no price (tier pricing is private).

export interface EnrollmentStudentContact {
  email: string;
  firstName: string;
}

export async function notifyEnrollmentCreated(
  enrollment: Enrollment,
  student: EnrollmentStudentContact,
  locale: string
): Promise<EmailDeliveryOutcome> {
  try {
    const course = await courseRepository.findCourseById(enrollment.courseId);
    if (!course) return "failed";
    const emailLocale = toEmailLocale(locale);
    return await emailService.sendEnrollmentConfirmation({
      to: student.email,
      locale: emailLocale,
      firstName: student.firstName,
      courseName: course.name,
      accountUrl: getLocalizedSiteUrl("/account/courses", emailLocale),
    });
  } catch {
    console.error("[email] enrollment.confirmation: could not prepare notification");
    return "failed";
  }
}
