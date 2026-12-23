import { z } from "zod";
import { MAILBOX_FOLDERS } from "@/modules/crm/types/mailbox";

// Admin mailbox inputs (/admin/messages). Every server action parses with these.

export const messageIdSchema = z.string().trim().min(1).max(64);

export const mailboxFolderSchema = z.enum(MAILBOX_FOLDERS);

export const threadFlagSchema = z.object({
  messageId: messageIdSchema,
  value: z.boolean(),
});

export const draftSchema = z.object({
  messageId: messageIdSchema,
  // Empty is allowed: saving an empty draft discards it.
  body: z.string().max(5000),
  locale: z.enum(["en", "fr", "fa"]),
});

export type DraftInput = z.infer<typeof draftSchema>;
