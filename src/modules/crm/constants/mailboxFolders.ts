import type { MailboxFolder } from "@/modules/crm/types/mailbox";

export const FOLDER_LABELS: Record<MailboxFolder, string> = {
  inbox: "Inbox",
  sent: "Sent",
  drafts: "Drafts",
  starred: "Important",
  trash: "Trash",
};

export const EMPTY_FOLDER_TEXT: Record<MailboxFolder, string> = {
  inbox: "No messages yet.",
  sent: "No replies sent yet.",
  drafts: "No drafts.",
  starred: "Star a conversation to keep it here.",
  trash: "Trash is empty.",
};

/** Bare path for a folder (Inbox is the default and has no query). */
export function folderHref(folder: MailboxFolder): string {
  return folder === "inbox" ? "/admin/messages" : `/admin/messages?folder=${folder}`;
}

export function threadHref(id: string, folder: MailboxFolder): string {
  return folder === "inbox" ? `/admin/messages/${id}` : `/admin/messages/${id}?folder=${folder}`;
}
