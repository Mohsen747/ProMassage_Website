"use server";

import { revalidatePath } from "next/cache";
import {
  contactMessageFormSchema,
  contactMessageReplySchema,
} from "@/modules/crm/validators/contactMessageSchema";
import * as contactMessageService from "@/modules/crm/services/contactMessageService";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";
import { runPublicAction } from "@/shared/abuse/publicAction";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";

// Public /contact submission + admin email reply. Mailbox actions (read,
// star, trash, drafts) live in mailboxActions.ts. These used to hand-roll
// their own result type because `shared/` could not import the academy
// module's action helper; now that `runAction` lives in `shared/actions/`, they
// use the same helper as every other action in the project.

export async function submitContactMessageAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  return runPublicAction({
    policy: SUBMISSION_POLICIES.contact,
    schema: contactMessageFormSchema,
    input,
    emailOf: (form) => form.email,
    handler: async (form) => {
      const locale = await getRequestLocaleSafe();
      const message = await contactMessageService.submitContactMessage(form, locale);
      return { id: message.id };
    },
  });
}

/** Admin only: email a reply to the sender and mark the message responded. */
export async function replyToContactMessageAction(
  input: unknown
): Promise<ActionResult<ContactMessage>> {
  const admin = await requireRole("admin");
  return runAction({
    schema: contactMessageReplySchema,
    input,
    handler: async (reply) => {
      const message = await contactMessageService.replyToContactMessage(reply, admin.id);
      revalidatePath("/admin/messages", "layout");
      return message;
    },
  });
}
