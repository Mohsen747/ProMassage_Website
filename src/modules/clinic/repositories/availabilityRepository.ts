import { prisma } from "@/shared/db/prismaClient";
import type {
  AvailabilityRule as PrismaRule,
  AvailabilityException as PrismaException,
} from "@prisma/client";
import type {
  AvailabilityRule,
  AvailabilityException,
} from "@/modules/clinic/types/availability";

// Data access for AvailabilityRule / AvailabilityException. ONLY this layer
// imports `prisma` (CONTRIBUTING.md §6). Slot generation — merging weekly rules
// with dated overrides and converting local minutes to UTC — belongs to the
// availability service; this file only reads and writes rows.

export interface AvailabilityRuleFilter {
  locationId?: string;
  /** Keep only rules whose optional validity window covers this date. */
  activeOn?: Date;
}

function toRule(row: PrismaRule): AvailabilityRule {
  return {
    id: row.id,
    practitionerId: row.practitionerId,
    locationId: row.locationId,
    weekday: row.weekday,
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    effectiveFrom: row.effectiveFrom,
    effectiveUntil: row.effectiveUntil,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toException(row: PrismaException): AvailabilityException {
  return {
    id: row.id,
    practitionerId: row.practitionerId,
    date: row.date,
    kind: row.kind,
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    note: row.note,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Weekly rules for one therapist. A null `effectiveFrom`/`effectiveUntil` means
 * "unbounded on that side", so an `activeOn` filter must let nulls through.
 */
export async function findAvailabilityRulesByPractitioner(
  practitionerId: string,
  filter: AvailabilityRuleFilter = {}
): Promise<AvailabilityRule[]> {
  const rows = await prisma.availabilityRule.findMany({
    where: {
      practitionerId,
      ...(filter.locationId ? { locationId: filter.locationId } : {}),
      ...(filter.activeOn
        ? {
            AND: [
              { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: filter.activeOn } }] },
              { OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: filter.activeOn } }] },
            ],
          }
        : {}),
    },
    orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
  });
  return rows.map(toRule);
}

/** All weekly rules at one clinic — the admin schedule grid. */
export async function findAvailabilityRulesByLocation(
  locationId: string
): Promise<AvailabilityRule[]> {
  const rows = await prisma.availabilityRule.findMany({
    where: { locationId },
    orderBy: [{ practitionerId: "asc" }, { weekday: "asc" }, { startMinute: "asc" }],
  });
  return rows.map(toRule);
}

/**
 * Dated overrides for one therapist within an inclusive calendar-date range.
 * `date` is a DATE column, so pass local calendar dates, not instants.
 */
export async function findAvailabilityExceptionsByPractitioner(
  practitionerId: string,
  from: Date,
  to: Date
): Promise<AvailabilityException[]> {
  const rows = await prisma.availabilityException.findMany({
    where: { practitionerId, date: { gte: from, lte: to } },
    orderBy: [{ date: "asc" }, { startMinute: "asc" }],
  });
  return rows.map(toException);
}
