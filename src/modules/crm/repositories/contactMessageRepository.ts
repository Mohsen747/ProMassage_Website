import { prisma } from "@/shared/db/prismaClient";
import type { Prisma } from "@prisma/client";
import type { ContactMessage, ContactMessageStatus } from "@/modules/crm/types/contactMessage";

export interface CreateContactMessageData {
  name: string;
  email: string;
  phone: string;
  message: string;
  replyToken: string;
}

export interface RecordReplyData {
  contactMessageId: string;
  body: string;
  locale: string;
  providerEmailId: string;
  sentById: string;
}

/** Everything a conversation needs, children oldest first. */
export const THREAD_INCLUDE = {
  replies: { orderBy: { sentAt: "asc" } },
  inboundReplies: { orderBy: { receivedAt: "asc" } },
  draft: true,
} satisfies Prisma.ContactMessageInclude;

type ThreadRow = Prisma.ContactMessageGetPayload<{ include: typeof THREAD_INCLUDE }>;

/** Map a Prisma row → the ORM-independent domain `ContactMessage`. */
export function toDomain(row: ThreadRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt,
    replyToken: row.replyToken,
    starredAt: row.starredAt,
    trashedAt: row.trashedAt,
    replies: row.replies.map((reply) => ({
      id: reply.id,
      body: reply.body,
      locale: reply.locale,
      sentAt: reply.sentAt,
    })),
    inboundReplies: row.inboundReplies.map((inbound) => ({
      id: inbound.id,
      fromEmail: inbound.fromEmail,
      fromName: inbound.fromName,
      subject: inbound.subject,
      text: inbound.text,
      receivedAt: inbound.receivedAt,
    })),
    draft: row.draft
      ? { body: row.draft.body, locale: row.draft.locale, updatedAt: row.draft.updatedAt }
      : null,
  };
}

export async function createContactMessage(
  data: CreateContactMessageData
): Promise<ContactMessage> {
  const row = await prisma.contactMessage.create({ data, include: THREAD_INCLUDE });
  return toDomain(row);
}

export async function findContactMessageById(id: string): Promise<ContactMessage | null> {
  const row = await prisma.contactMessage.findUnique({ where: { id }, include: THREAD_INCLUDE });
  return row ? toDomain(row) : null;
}

export async function findContactMessageByReplyToken(
  replyToken: string
): Promise<ContactMessage | null> {
  const row = await prisma.contactMessage.findUnique({
    where: { replyToken },
    include: THREAD_INCLUDE,
  });
  return row ? toDomain(row) : null;
}

/** Most recent conversation with this sender that is not in the trash. */
export async function findLatestBySenderEmail(email: string): Promise<ContactMessage | null> {
  const row = await prisma.contactMessage.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, trashedAt: null },
    orderBy: { createdAt: "desc" },
    include: THREAD_INCLUDE,
  });
  return row ? toDomain(row) : null;
}

/** Give a conversation created before the mailbox (no token) its token. */
export async function setReplyTokenIfMissing(id: string, replyToken: string): Promise<string> {
  await prisma.contactMessage.updateMany({ where: { id, replyToken: null }, data: { replyToken } });
  const row = await prisma.contactMessage.findUniqueOrThrow({
    where: { id },
    select: { replyToken: true },
  });
  return row.replyToken ?? replyToken;
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  await prisma.contactMessage.update({ where: { id }, data: { status } });
}

/**
 * Store a sent reply, mark the conversation responded and drop its draft, in
 * one transaction.
 */
export async function recordReply(data: RecordReplyData): Promise<ContactMessage> {
  const [, row] = await prisma.$transaction([
    prisma.contactMessageDraft.deleteMany({ where: { contactMessageId: data.contactMessageId } }),
    prisma.contactMessage.update({
      where: { id: data.contactMessageId },
      data: {
        status: "responded",
        replies: {
          create: {
            body: data.body,
            locale: data.locale,
            providerEmailId: data.providerEmailId,
            sentById: data.sentById,
          },
        },
      },
      include: THREAD_INCLUDE,
    }),
  ]);
  return toDomain(row);
}

/** Unread conversations outside the trash (sidebar badge, Inbox count). */
export async function countNew(): Promise<number> {
  return prisma.contactMessage.count({ where: { status: "new", trashedAt: null } });
}
