import { prisma } from "@/shared/db/prismaClient";
import type { Prisma } from "@prisma/client";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import type { MailboxCounts, MailboxFolder } from "@/modules/crm/types/mailbox";
import { THREAD_INCLUDE, toDomain } from "@/modules/crm/repositories/contactMessageRepository";

// Folder queries and per-conversation flags for the /admin/messages mailbox.

/** Upper bound per folder; a clinic contact inbox stays far below it. */
const FOLDER_LIMIT = 500;

const FOLDER_WHERE: Record<MailboxFolder, Prisma.ContactMessageWhereInput> = {
  inbox: { trashedAt: null },
  sent: { trashedAt: null, replies: { some: {} } },
  drafts: { trashedAt: null, draft: { isNot: null } },
  starred: { trashedAt: null, starredAt: { not: null } },
  trash: { trashedAt: { not: null } },
};

export interface InboundReplyData {
  contactMessageId: string;
  providerEmailId: string;
  fromEmail: string;
  fromName: string | null;
  subject: string;
  text: string;
  receivedAt: Date;
}

export interface NewInboundThreadData {
  name: string;
  email: string;
  replyToken: string;
  inbound: Omit<InboundReplyData, "contactMessageId">;
}

export async function findFolder(folder: MailboxFolder): Promise<ContactMessage[]> {
  const rows = await prisma.contactMessage.findMany({
    where: FOLDER_WHERE[folder],
    orderBy: { createdAt: "desc" },
    take: FOLDER_LIMIT,
    include: THREAD_INCLUDE,
  });
  return rows.map(toDomain);
}

export async function countFolders(): Promise<MailboxCounts> {
  const [inboxUnread, drafts] = await Promise.all([
    prisma.contactMessage.count({ where: { status: "new", trashedAt: null } }),
    prisma.contactMessage.count({ where: FOLDER_WHERE.drafts }),
  ]);
  return { inboxUnread, drafts };
}

/** Mark read only if unread, so "responded" is never downgraded to "read". */
export async function markRead(id: string): Promise<void> {
  await prisma.contactMessage.updateMany({ where: { id, status: "new" }, data: { status: "read" } });
}

export async function setStarred(id: string, starred: boolean): Promise<void> {
  await prisma.contactMessage.update({
    where: { id },
    data: { starredAt: starred ? new Date() : null },
  });
}

export async function setTrashed(id: string, trashed: boolean): Promise<void> {
  await prisma.contactMessage.update({
    where: { id },
    data: { trashedAt: trashed ? new Date() : null },
  });
}

/** Permanent delete; only conversations already in the trash. */
export async function deleteTrashed(id: string): Promise<number> {
  const result = await prisma.contactMessage.deleteMany({ where: { id, trashedAt: { not: null } } });
  return result.count;
}

export async function upsertDraft(contactMessageId: string, body: string, locale: string): Promise<void> {
  await prisma.contactMessageDraft.upsert({
    where: { contactMessageId },
    create: { contactMessageId, body, locale },
    update: { body, locale },
  });
}

export async function deleteDraft(contactMessageId: string): Promise<void> {
  await prisma.contactMessageDraft.deleteMany({ where: { contactMessageId } });
}

export async function inboundExists(providerEmailId: string): Promise<boolean> {
  const row = await prisma.contactMessageInbound.findUnique({
    where: { providerEmailId },
    select: { id: true },
  });
  return row !== null;
}

/**
 * Attach a customer reply to its conversation and mark it unread again (status
 * "new"), so it surfaces in the inbox and the badge — for old code too. A
 * reply to a trashed conversation brings it back to the inbox.
 */
export async function addInboundReply(data: InboundReplyData): Promise<void> {
  const { contactMessageId, ...inbound } = data;
  await prisma.$transaction([
    prisma.contactMessageInbound.create({ data: { contactMessageId, ...inbound } }),
    prisma.contactMessage.update({
      where: { id: contactMessageId },
      data: { status: "new", trashedAt: null },
    }),
  ]);
}

/**
 * An email that matches no conversation starts a new one. The email itself is
 * stored as the thread's first inbound reply (so the unique provider id keeps
 * retries idempotent) and the contact-form `message` stays empty.
 */
export async function createThreadFromInbound(data: NewInboundThreadData): Promise<void> {
  await prisma.contactMessage.create({
    data: {
      name: data.name,
      email: data.email,
      phone: "",
      message: "",
      replyToken: data.replyToken,
      createdAt: data.inbound.receivedAt,
      inboundReplies: { create: data.inbound },
    },
  });
}
