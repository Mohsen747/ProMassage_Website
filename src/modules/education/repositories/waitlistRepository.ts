import { prisma } from "@/shared/db/prismaClient";
import type { Waitlist as PrismaWaitlist } from "@prisma/client";
import type { WaitlistEntry, WaitlistStatus } from "@/modules/education/types/waitlist";

export interface CreateWaitlistData {
  name: string;
  email: string;
  phone: string;
  programSlug: string | null;
  notes: string | null;
}

/** Map a Prisma row → the ORM-independent domain `WaitlistEntry`. */
function toDomain(row: PrismaWaitlist): WaitlistEntry {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    programSlug: row.programSlug,
    courseId: row.courseId,
    status: row.status,
    notes: row.notes,
    createdAt: row.createdAt,
  };
}

export async function createWaitlistEntry(data: CreateWaitlistData): Promise<WaitlistEntry> {
  const row = await prisma.waitlist.create({ data });
  return toDomain(row);
}

/** All waitlist entries, newest first (admin list). */
export async function findAllWaitlistEntries(): Promise<WaitlistEntry[]> {
  const rows = await prisma.waitlist.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map(toDomain);
}

export async function updateWaitlistStatus(
  id: string,
  status: WaitlistStatus
): Promise<WaitlistEntry> {
  const row = await prisma.waitlist.update({ where: { id }, data: { status } });
  return toDomain(row);
}

/** Count of pending entries (admin dashboard badge). */
export async function countPending(): Promise<number> {
  return prisma.waitlist.count({ where: { status: "pending" } });
}
