"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as mailboxService from "@/modules/crm/services/mailboxService";
import {
  draftSchema,
  messageIdSchema,
  threadFlagSchema,
} from "@/modules/crm/validators/mailboxSchema";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";

// Admin mailbox actions for /admin/messages. Every one checks the admin role on
// the server and validates its input before touching the database. "layout"
// revalidation refreshes the sidebar unread badge as well as the page.

async function adminAction<T>(
  schema: z.ZodType<T>,
  input: unknown,
  handler: (parsed: T) => Promise<void>
): Promise<ActionResult<null>> {
  await requireRole("admin");
  return runAction({
    schema,
    input,
    handler: async (parsed) => {
      await handler(parsed);
      revalidatePath("/admin/messages", "layout");
      return null;
    },
  });
}

export async function markThreadReadAction(messageId: unknown): Promise<ActionResult<null>> {
  return adminAction(messageIdSchema, messageId, (id) => mailboxService.markRead(id));
}

export async function setThreadUnreadAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction(threadFlagSchema, input, ({ messageId, value }) =>
    value ? mailboxService.markUnread(messageId) : mailboxService.markRead(messageId)
  );
}

export async function setThreadStarredAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction(threadFlagSchema, input, ({ messageId, value }) =>
    mailboxService.setStarred(messageId, value)
  );
}

export async function setThreadTrashedAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction(threadFlagSchema, input, ({ messageId, value }) =>
    value ? mailboxService.moveToTrash(messageId) : mailboxService.restoreFromTrash(messageId)
  );
}

export async function deleteThreadForeverAction(messageId: unknown): Promise<ActionResult<null>> {
  return adminAction(messageIdSchema, messageId, (id) => mailboxService.deleteForever(id));
}

export async function saveDraftAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction(draftSchema, input, (draft) => mailboxService.saveDraft(draft));
}

export async function discardDraftAction(messageId: unknown): Promise<ActionResult<null>> {
  return adminAction(messageIdSchema, messageId, (id) => mailboxService.discardDraft(id));
}
