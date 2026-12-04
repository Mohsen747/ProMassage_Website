import type { HealthFormSubmission as PrismaSubmission } from "@prisma/client";
import { prisma } from "@/shared/db/prismaClient";
import type {
  HealthAnswers,
  HealthFormListItem,
  HealthFormSubmission,
} from "@/modules/health/types/healthForm";

// Data access for health intake forms. ONLY this layer imports `prisma`.
// List queries SELECT identity columns only — health answers are read solely
// for the single-submission admin view.

export interface CreateHealthFormData {
  formVersion: string;
  locale: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** UTC midnight of the birth date (DATE column). */
  dateOfBirth: Date;
  answers: HealthAnswers;
  consentGiven: boolean;
  signatureName: string;
  signedAt: Date;
}

/** Accept only the stored JSON shape we write; anything else becomes empty. */
function toAnswers(value: unknown): HealthAnswers {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const answers: HealthAnswers = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") answers[key] = entry;
    else if (Array.isArray(entry)) answers[key] = entry.filter((item): item is string => typeof item === "string");
  }
  return answers;
}

function toDomain(row: PrismaSubmission): HealthFormSubmission {
  return {
    id: row.id,
    formVersion: row.formVersion,
    locale: row.locale,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    phone: row.phone,
    dateOfBirth: row.dateOfBirth.toISOString().slice(0, 10),
    answers: toAnswers(row.answers),
    consentGiven: row.consentGiven,
    signatureName: row.signatureName,
    signedAt: row.signedAt,
    status: row.status,
    reviewedAt: row.reviewedAt,
    reviewedById: row.reviewedById,
    createdAt: row.createdAt,
  };
}

export async function createHealthFormSubmission(data: CreateHealthFormData): Promise<{ id: string }> {
  return prisma.healthFormSubmission.create({ data, select: { id: true } });
}

/** Newest first, without health answers. */
export async function findHealthFormList(limit = 200): Promise<HealthFormListItem[]> {
  return prisma.healthFormSubmission.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, firstName: true, lastName: true, email: true, status: true, createdAt: true },
  });
}

export async function findHealthFormById(id: string): Promise<HealthFormSubmission | null> {
  const row = await prisma.healthFormSubmission.findUnique({ where: { id } });
  return row ? toDomain(row) : null;
}

export async function markHealthFormReviewed(id: string, reviewerId: string, at: Date): Promise<void> {
  await prisma.healthFormSubmission.update({
    where: { id },
    data: { status: "reviewed", reviewedAt: at, reviewedById: reviewerId },
  });
}

export async function countNewHealthForms(): Promise<number> {
  return prisma.healthFormSubmission.count({ where: { status: "new" } });
}
