"use server";

import { waitlistFormSchema, waitlistStatusSchema } from "@/modules/education/validators/waitlistSchema";
import * as waitlistService from "@/modules/education/services/waitlistService";
import type { WaitlistEntry } from "@/modules/education/types/waitlist";
import { runAction, type ActionResult } from "@/modules/education/server/actions/actionResult";
import { requireRole } from "@/shared/auth/session";
import { revalidatePath } from "next/cache";

// Public waitlist submission (/academy/schedule) + admin status update.

export async function submitWaitlistAction(input: unknown): Promise<ActionResult<WaitlistEntry>> {
  return runAction({
    schema: waitlistFormSchema,
    input,
    handler: (form) => waitlistService.submitWaitlist(form),
  });
}

export async function updateWaitlistStatusAction(
  id: string,
  status: unknown
): Promise<ActionResult<WaitlistEntry>> {
  await requireRole("admin");
  return runAction({
    schema: waitlistStatusSchema,
    input: status,
    handler: async (next) => {
      const entry = await waitlistService.setWaitlistStatus(id, next);
      revalidatePath("/admin/waitlist");
      return entry;
    },
  });
}
