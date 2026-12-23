import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import type { MailboxCounts, MailboxFolder, ThreadEntry, ThreadSummary } from "@/modules/crm/types/mailbox";
import type { DraftInput } from "@/modules/crm/validators/mailboxSchema";
import { ContactMessageNotFoundError } from "@/modules/crm/constants/errors";
import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as mailboxRepository from "@/modules/crm/repositories/mailboxRepository";
import { buildThread, sortByLastActivity, summarizeThread } from "@/modules/crm/utils/threadBuilder";

// Mailbox operations behind /admin/messages. Read state lives in `status`
// ("new" = unread): opening marks read, replying marks responded, and a
// customer's emailed reply marks the conversation unread again.

export interface ThreadView {
  message: ContactMessage;
  entries: ThreadEntry[];
}

export async function listFolder(folder: MailboxFolder): Promise<ThreadSummary[]> {
  const messages = await mailboxRepository.findFolder(folder);
  return sortByLastActivity(messages.map(summarizeThread));
}

export async function getFolderCounts(): Promise<MailboxCounts> {
  return mailboxRepository.countFolders();
}

export async function getThread(id: string): Promise<ThreadView> {
  const message = await contactMessageRepository.findContactMessageById(id);
  if (!message) throw new ContactMessageNotFoundError();
  return { message, entries: buildThread(message) };
}

export async function markRead(id: string): Promise<void> {
  await mailboxRepository.markRead(id);
}

export async function markUnread(id: string): Promise<void> {
  await contactMessageRepository.updateContactMessageStatus(id, "new");
}

export async function setStarred(id: string, starred: boolean): Promise<void> {
  await mailboxRepository.setStarred(id, starred);
}

export async function moveToTrash(id: string): Promise<void> {
  await mailboxRepository.setTrashed(id, true);
}

export async function restoreFromTrash(id: string): Promise<void> {
  await mailboxRepository.setTrashed(id, false);
}

/** Deletes the conversation and everything in it; only from the trash. */
export async function deleteForever(id: string): Promise<void> {
  const deleted = await mailboxRepository.deleteTrashed(id);
  if (deleted === 0) throw new ContactMessageNotFoundError();
}

export async function saveDraft({ messageId, body, locale }: DraftInput): Promise<void> {
  if (body.trim() === "") {
    await mailboxRepository.deleteDraft(messageId);
    return;
  }
  await mailboxRepository.upsertDraft(messageId, body, locale);
}

export async function discardDraft(messageId: string): Promise<void> {
  await mailboxRepository.deleteDraft(messageId);
}
