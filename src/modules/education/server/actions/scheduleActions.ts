"use server";

import { intakeFormSchema } from "@/modules/education/validators/intakeSchema";
import { idSchema } from "@/shared/validators/common";
import * as scheduleService from "@/modules/education/services/scheduleService";
import type { CourseIntake } from "@/modules/education/types/schedule";
import { runAction, type ActionResult } from "@/modules/education/server/actions/actionResult";
import { requireRole } from "@/shared/auth/session";

// Admin intake CRUD (/admin/courses/[id]/intakes).

export async function createIntakeAction(
  courseId: string,
  input: unknown
): Promise<ActionResult<CourseIntake>> {
  await requireRole("admin");
  return runAction({
    schema: intakeFormSchema,
    input,
    handler: (form) => scheduleService.createIntake(courseId, form),
  });
}

export async function updateIntakeAction(
  id: string,
  input: unknown
): Promise<ActionResult<CourseIntake>> {
  await requireRole("admin");
  return runAction({
    schema: intakeFormSchema,
    input,
    handler: (form) => scheduleService.updateIntake(id, form),
  });
}

export async function deleteIntakeAction(id: string): Promise<ActionResult<{ id: string }>> {
  await requireRole("admin");
  return runAction({
    schema: idSchema,
    input: id,
    handler: async (intakeId) => {
      await scheduleService.deleteIntake(intakeId);
      return { id: intakeId };
    },
  });
}
