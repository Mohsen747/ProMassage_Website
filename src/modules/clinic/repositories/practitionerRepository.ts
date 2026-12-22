import { prisma } from "@/shared/db/prismaClient";
import type { Practitioner as PrismaPractitioner } from "@prisma/client";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import type { ServiceSlug } from "@/data/serviceBase";

// Data access for Practitioner and its two join tables. ONLY this layer imports
// `prisma` (CONTRIBUTING.md §6).

/** Map a Prisma row → the ORM-independent domain `Practitioner`. */
function toDomain(row: PrismaPractitioner): Practitioner {
  return {
    id: row.id,
    userId: row.userId,
    firstName: row.firstName,
    lastName: row.lastName,
    slug: row.slug,
    bio: row.bio,
    photoUrl: row.photoUrl,
    email: row.email,
    bufferMinutes: row.bufferMinutes,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function findPractitionerById(id: string): Promise<Practitioner | null> {
  const row = await prisma.practitioner.findUnique({ where: { id } });
  return row ? toDomain(row) : null;
}

export async function findPractitionerBySlug(slug: string): Promise<Practitioner | null> {
  const row = await prisma.practitioner.findUnique({ where: { slug } });
  return row ? toDomain(row) : null;
}

/** Active therapists, alphabetical (admin lists and the booking picker). */
export async function findActivePractitioners(): Promise<Practitioner[]> {
  const rows = await prisma.practitioner.findMany({
    where: { isActive: true },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });
  return rows.map(toDomain);
}

/** Active therapists who work at one clinic. */
export async function findPractitionersByLocation(locationId: string): Promise<Practitioner[]> {
  const rows = await prisma.practitioner.findMany({
    where: { isActive: true, locations: { some: { locationId } } },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });
  return rows.map(toDomain);
}

/** Active therapists who offer one treatment, optionally narrowed to a clinic. */
export async function findPractitionersByService(
  serviceSlug: ServiceSlug,
  locationId?: string
): Promise<Practitioner[]> {
  const rows = await prisma.practitioner.findMany({
    where: {
      isActive: true,
      services: { some: { serviceSlug } },
      ...(locationId ? { locations: { some: { locationId } } } : {}),
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });
  return rows.map(toDomain);
}

/** The treatments one therapist offers, as catalog slugs. */
export async function findServiceSlugsByPractitioner(practitionerId: string): Promise<string[]> {
  const rows = await prisma.practitionerService.findMany({
    where: { practitionerId },
    orderBy: { serviceSlug: "asc" },
  });
  return rows.map((row) => row.serviceSlug);
}

/** The clinics one therapist works at, as location ids. */
export async function findLocationIdsByPractitioner(practitionerId: string): Promise<string[]> {
  const rows = await prisma.practitionerLocation.findMany({ where: { practitionerId } });
  return rows.map((row) => row.locationId);
}

// --- Admin writes (/admin/clinic/practitioners) ---

/** Fields an admin edits; the slug is fixed at creation by the service. */
export interface PractitionerWriteData {
  firstName: string;
  lastName: string;
  email: string;
  bio: string | null;
  bufferMinutes: number;
  isActive: boolean;
}

/** Every therapist, active or not, alphabetical (admin list only). */
export async function findAllPractitioners(): Promise<Practitioner[]> {
  const rows = await prisma.practitioner.findMany({
    orderBy: [{ isActive: "desc" }, { firstName: "asc" }, { lastName: "asc" }],
  });
  return rows.map(toDomain);
}

/**
 * Create a therapist together with the clinics they work at and the treatments
 * they offer, in one transaction so a half-created therapist never shows up
 * in the booking picker.
 */
export async function createPractitioner(
  data: PractitionerWriteData & { slug: string },
  locationIds: string[],
  serviceSlugs: ServiceSlug[]
): Promise<Practitioner> {
  const row = await prisma.practitioner.create({
    data: {
      ...data,
      locations: { create: locationIds.map((locationId) => ({ locationId })) },
      services: { create: serviceSlugs.map((serviceSlug) => ({ serviceSlug })) },
    },
  });
  return toDomain(row);
}

/**
 * Update a therapist's details and REPLACE their treatment list. Locations are
 * left alone: the admin screen only manages the Hymus assignment at creation.
 */
export async function updatePractitioner(
  id: string,
  data: PractitionerWriteData,
  serviceSlugs: ServiceSlug[]
): Promise<Practitioner> {
  const [, , row] = await prisma.$transaction([
    prisma.practitionerService.deleteMany({ where: { practitionerId: id } }),
    prisma.practitionerService.createMany({
      data: serviceSlugs.map((serviceSlug) => ({ practitionerId: id, serviceSlug })),
    }),
    prisma.practitioner.update({ where: { id }, data }),
  ]);
  return toDomain(row);
}
