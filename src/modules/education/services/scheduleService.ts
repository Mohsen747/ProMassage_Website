import type { CourseIntake, CourseSession } from "@/modules/education/types/schedule";
import type { IntakeFormInput } from "@/modules/education/validators/intakeSchema";
import * as scheduleRepository from "@/modules/education/repositories/scheduleRepository";
import * as courseRepository from "@/modules/education/repositories/courseRepository";
import * as enrollmentRepository from "@/modules/education/repositories/enrollmentRepository";
import { InvalidStateError, NotFoundError } from "@/modules/education/constants/errors";

// Schedule logic: public reads for the /academy/schedule calendar and the
// enrollment intake selector, plus admin intake CRUD (/admin/courses/[id]/intakes).

export async function getUpcomingIntakes(): Promise<CourseIntake[]> {
  return scheduleRepository.findUpcomingIntakes();
}

export async function getIntakesForCourse(courseId: string): Promise<CourseIntake[]> {
  return scheduleRepository.findIntakesByCourse(courseId);
}

export async function getIntake(id: string): Promise<CourseIntake> {
  const intake = await scheduleRepository.findIntakeById(id);
  if (!intake) throw new NotFoundError("Course intake");
  return intake;
}

export async function getIntakeSessions(intakeId: string): Promise<CourseSession[]> {
  const intake = await scheduleRepository.findIntakeById(intakeId);
  if (!intake) throw new NotFoundError("Course intake");
  return scheduleRepository.findSessionsByIntake(intakeId);
}

// --- Admin CRUD ---

export async function createIntake(
  courseId: string,
  form: IntakeFormInput
): Promise<CourseIntake> {
  const course = await courseRepository.findCourseById(courseId);
  if (!course) throw new NotFoundError("Course");
  return scheduleRepository.createIntake({ courseId, ...form });
}

export async function updateIntake(id: string, form: IntakeFormInput): Promise<CourseIntake> {
  const existing = await scheduleRepository.findIntakeById(id);
  if (!existing) throw new NotFoundError("Course intake");
  return scheduleRepository.updateIntake(id, form);
}

/**
 * Hard-delete an intake. Blocked once students have enrolled in it — deleting
 * would cascade-remove its sessions (and their attendance) and orphan the
 * cohort link. Cancel it instead (set status = cancelled).
 */
export async function deleteIntake(id: string): Promise<void> {
  const existing = await scheduleRepository.findIntakeById(id);
  if (!existing) throw new NotFoundError("Course intake");
  const enrollmentCount = await enrollmentRepository.countEnrollmentsForIntake(id);
  if (enrollmentCount > 0) {
    throw new InvalidStateError(
      "This intake has enrollments — set its status to Cancelled instead of deleting it"
    );
  }
  await scheduleRepository.deleteIntake(id);
}
