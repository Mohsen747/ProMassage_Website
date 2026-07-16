"use server";

import { intakeFormSchema } from "@/modules/education/validators/intakeSchema";
import { idSchema } from "@/shared/validators/common";
import * as scheduleService from "@/modules/education/services/scheduleService";
import type { CourseIntake } from "@/modules/education/types/schedule";
import { runAction, type ActionResult } from "@/modules/education/server/actions/actionResult";
import { revalidateAcademy } from "@/modules/education/server/actions/revalidateAcademy";
import { requireRole } from "@/shared/auth/session";

// Admin intake CRUD (/admin/courses/[id]/intakes). Admin pages are force-dynamic
// (admin layout), so only the public academy pages need revalidation.

export async function createIntakeAction(
  courseId: string,
  input: unknown
): Promise<ActionResult<CourseIntake>> {
  await requireRole("admin");
  return runAction({
    schema: intakeFormSchema,
    input,
    handler: async (form) => {
      const intake = await scheduleService.createIntake(courseId, form);
      revalidateAcademy();
      return intake;
    },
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
    handler: async (form) => {
      const intake = await scheduleService.updateIntake(id, form);
      revalidateAcademy();
      return intake;
    },
  });
}

export async function deleteIntakeAction(id: string): Promise<ActionResult<{ id: string }>> {
  await requireRole("admin");
  return runAction({
    schema: idSchema,
    input: id,
    handler: async (intakeId) => {
      await scheduleService.deleteIntake(intakeId);
      revalidateAcademy();
      return { id: intakeId };
    },
  });
}
