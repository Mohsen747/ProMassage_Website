import { prisma } from "@/shared/db/prismaClient";
import type {
  ContactMessage as PrismaContactMessage,
  ContactMessageReply as PrismaContactMessageReply,
} from "@prisma/client";
import type {
  ContactMessage,
  ContactMessageReply,
  ContactMessageStatus,
} from "@/modules/crm/types/contactMessage";

export interface CreateContactMessageData {
  name: string;
  email: string;
  phone: string;
  message: string;
}

export interface RecordReplyData {
  contactMessageId: string;
  body: string;
  locale: string;
  providerEmailId: string;
  sentById: string;
}

type RowWithReplies = PrismaContactMessage & { replies?: PrismaContactMessageReply[] };

const REPLIES_OLDEST_FIRST = { replies: { orderBy: { sentAt: "asc" as const } } };

function replyToDomain(row: PrismaContactMessageReply): ContactMessageReply {
  return { id: row.id, body: row.body, locale: row.locale, sentAt: row.sentAt };
}

/** Map a Prisma row → the ORM-independent domain `ContactMessage`. */
function toDomain(row: RowWithReplies): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt,
    replies: (row.replies ?? []).map(replyToDomain),
  };
}

export async function createContactMessage(
  data: CreateContactMessageData
): Promise<ContactMessage> {
  const row = await prisma.contactMessage.create({ data });
  return toDomain(row);
}

/** All messages, newest first, each with its replies (admin inbox). */
export async function findAllContactMessages(): Promise<ContactMessage[]> {
  const rows = await prisma.contactMessage.findMany({
    orderBy: { createdAt: "desc" },
    include: REPLIES_OLDEST_FIRST,
  });
  return rows.map(toDomain);
}

export async function findContactMessageById(id: string): Promise<ContactMessage | null> {
  const row = await prisma.contactMessage.findUnique({ where: { id }, include: REPLIES_OLDEST_FIRST });
  return row ? toDomain(row) : null;
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<ContactMessage> {
  const row = await prisma.contactMessage.update({ where: { id }, data: { status } });
  return toDomain(row);
}

/** Store a sent reply and mark the message responded, atomically. */
export async function recordReply(data: RecordReplyData): Promise<ContactMessage> {
  const row = await prisma.contactMessage.update({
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
    include: REPLIES_OLDEST_FIRST,
  });
  return toDomain(row);
}

/** Count of unread ("new") messages (admin sidebar and dashboard badge). */
export async function countNew(): Promise<number> {
  return prisma.contactMessage.count({ where: { status: "new" } });
}
