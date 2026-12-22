import { prisma } from "@/shared/db/prismaClient";
import type { Location as PrismaLocation } from "@prisma/client";
import type { Location } from "@/modules/clinic/types/location";

// Data access for Location. ONLY this layer imports `prisma`; services depend on
// these functions, not the ORM (CONTRIBUTING.md §6).
//
// Only "hymus" is booked in-house today — Kirkland stays on JaneApp and has no
// row here — but nothing in this file assumes a single location.

/** Map a Prisma row → the ORM-independent domain `Location`. */
function toDomain(row: PrismaLocation): Location {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    addressLine1: row.addressLine1,
    city: row.city,
    postalCode: row.postalCode,
    timezone: row.timezone,
    treatmentRoomCount: row.treatmentRoomCount,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function findLocationBySlug(slug: string): Promise<Location | null> {
  const row = await prisma.location.findUnique({ where: { slug } });
  return row ? toDomain(row) : null;
}

export async function findLocationById(id: string): Promise<Location | null> {
  const row = await prisma.location.findUnique({ where: { id } });
  return row ? toDomain(row) : null;
}

/** Bookable locations, for the public location picker. */
export async function findActiveLocations(): Promise<Location[]> {
  const rows = await prisma.location.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
  return rows.map(toDomain);
}
