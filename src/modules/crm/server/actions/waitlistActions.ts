"use server";

import { revalidatePath } from "next/cache";
import {
  waitlistFormSchema,
  waitlistStatusSchema,
} from "@/modules/crm/validators/waitlistSchema";
import * as waitlistService from "@/modules/crm/services/waitlistService";
import type { WaitlistEntry } from "@/modules/crm/types/waitlist";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";
import { runPublicAction } from "@/shared/abuse/publicAction";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";

// Public waitlist submission (/academy/schedule) + admin status update.

export async function submitWaitlistAction(input: unknown): Promise<ActionResult<WaitlistEntry>> {
  return runPublicAction({
    policy: SUBMISSION_POLICIES.waitlist,
    schema: waitlistFormSchema,
    input,
    emailOf: (form) => form.email,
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
