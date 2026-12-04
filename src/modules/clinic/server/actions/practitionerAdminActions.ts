"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { idSchema } from "@/shared/validators/common";
import { practitionerFormSchema } from "@/modules/clinic/validators/practitionerSchema";
import { timeOffSchema, weeklyHoursSchema } from "@/modules/clinic/validators/scheduleSchema";
import * as practitionerAdminService from "@/modules/clinic/services/practitionerAdminService";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";

// Admin: therapists, weekly hours and time off (/admin/clinic/practitioners).
// `requireRole` runs before `runAction`, as in `appointmentAdminActions.ts`.
// Every write revalidates /book too, because the picker reads the same rows.

const LIST_PATH = "/admin/clinic/practitioners";

const INVALID_ID: ActionResult<never> = {
  ok: false,
  error: "Unknown therapist",
  code: "VALIDATION_ERROR",
};

function isValidId(value: string): boolean {
  return idSchema.safeParse(value).success;
}

function revalidateSchedule(practitionerId?: string): void {
  revalidatePath(LIST_PATH);
  if (practitionerId) revalidatePath(`${LIST_PATH}/${practitionerId}`);
  revalidatePath("/book");
}

export async function createPractitionerAction(
  input: unknown
): Promise<ActionResult<Practitioner>> {
  await requireRole("admin");
  return runAction({
    schema: practitionerFormSchema,
    input,
    handler: async (form) => {
      const practitioner = await practitionerAdminService.createPractitioner(form);
      revalidateSchedule();
      return practitioner;
    },
  });
}

export async function updatePractitionerAction(
  practitionerId: string,
  input: unknown
): Promise<ActionResult<Practitioner>> {
  await requireRole("admin");
  if (!isValidId(practitionerId)) return INVALID_ID;
  return runAction({
    schema: practitionerFormSchema,
    input,
    handler: async (form) => {
      const practitioner = await practitionerAdminService.updatePractitioner(practitionerId, form);
      revalidateSchedule(practitionerId);
      return practitioner;
    },
  });
}

export async function setWeeklyHoursAction(
  practitionerId: string,
  input: unknown
): Promise<ActionResult<{ shiftCount: number }>> {
  await requireRole("admin");
  if (!isValidId(practitionerId)) return INVALID_ID;
  return runAction({
    schema: weeklyHoursSchema,
    input,
    handler: async (hours) => {
      const rules = await practitionerAdminService.setWeeklyHours(practitionerId, hours);
      revalidateSchedule(practitionerId);
      return { shiftCount: rules.length };
    },
  });
}

export async function addTimeOffAction(
  practitionerId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("admin");
  if (!isValidId(practitionerId)) return INVALID_ID;
  return runAction({
    schema: timeOffSchema,
    input,
    handler: async (entry) => {
      const exception = await practitionerAdminService.addTimeOff(practitionerId, entry);
      revalidateSchedule(practitionerId);
      return { id: exception.id };
    },
  });
}

export async function removeTimeOffAction(
  practitionerId: string,
  exceptionId: string
): Promise<ActionResult<{ id: string }>> {
  await requireRole("admin");
  return runAction({
    schema: z.object({ practitionerId: idSchema, exceptionId: idSchema }),
    input: { practitionerId, exceptionId },
    handler: async (ids) => {
      await practitionerAdminService.removeTimeOff(ids.practitionerId, ids.exceptionId);
      revalidateSchedule(ids.practitionerId);
      return { id: ids.exceptionId };
    },
  });
}
