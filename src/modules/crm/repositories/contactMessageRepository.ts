import { prisma } from "@/shared/db/prismaClient";
import type { ContactMessage as PrismaContactMessage } from "@prisma/client";
import type { ContactMessage, ContactMessageStatus } from "@/modules/crm/types/contactMessage";

export interface CreateContactMessageData {
  name: string;
  email: string;
  phone: string;
  message: string;
}

/** Map a Prisma row → the ORM-independent domain `ContactMessage`. */
function toDomain(row: PrismaContactMessage): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt,
  };
}

export async function createContactMessage(
  data: CreateContactMessageData
): Promise<ContactMessage> {
  const row = await prisma.contactMessage.create({ data });
  return toDomain(row);
}

/** All messages, newest first (admin inbox). */
export async function findAllContactMessages(): Promise<ContactMessage[]> {
  const rows = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map(toDomain);
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<ContactMessage> {
  const row = await prisma.contactMessage.update({ where: { id }, data: { status } });
  return toDomain(row);
}

/** Count of unread ("new") messages (admin dashboard badge). */
export async function countNew(): Promise<number> {
  return prisma.contactMessage.count({ where: { status: "new" } });
}
