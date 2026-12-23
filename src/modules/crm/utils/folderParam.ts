import type { MailboxFolder } from "@/modules/crm/types/mailbox";
import { mailboxFolderSchema } from "@/modules/crm/validators/mailboxSchema";

/** `?folder=` from the URL; anything unknown means Inbox. */
export function parseFolderParam(value: string | string[] | undefined): MailboxFolder {
  const parsed = mailboxFolderSchema.safeParse(Array.isArray(value) ? value[0] : value);
  return parsed.success ? parsed.data : "inbox";
}
