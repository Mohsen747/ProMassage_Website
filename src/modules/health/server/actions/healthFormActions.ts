"use server";

import { revalidatePath } from "next/cache";
import { healthFormSchema } from "@/modules/health/validators/healthFormSchema";
import * as healthFormService from "@/modules/health/services/healthFormService";
import { idSchema } from "@/shared/validators/common";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";
import { runPublicAction } from "@/shared/abuse/publicAction";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";
import { isHealthFormEnabled } from "@/modules/health/config/launchFlag";
import { HealthFormClosedError } from "@/modules/health/constants/errors";

// Public submission of the health intake form, and the admin "reviewed" flag.
// The public action returns only an id — never echoes health data back.

export async function submitHealthFormAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  // Launch guard first: while the form is closed nothing is validated, stored or emailed.
  if (!isHealthFormEnabled()) {
    const closed = new HealthFormClosedError();
    return { ok: false, error: closed.message, code: closed.code };
  }
  return runPublicAction({
    policy: SUBMISSION_POLICIES.healthForm,
    schema: healthFormSchema,
    input,
    emailOf: (form) => (typeof form.answers.email === "string" ? form.answers.email : null),
    handler: async (form) => healthFormService.submitHealthForm(form, await getRequestLocaleSafe()),
  });
}

export async function markHealthFormReviewedAction(id: string): Promise<ActionResult<{ id: string }>> {
  const admin = await requireRole("admin");
  return runAction({
    schema: idSchema,
    input: id,
    handler: async (submissionId) => {
      await healthFormService.markReviewed(submissionId, admin.id);
      revalidatePath("/admin/health-forms");
      revalidatePath(`/admin/health-forms/${submissionId}`);
      return { id: submissionId };
    },
  });
}
