import { serviceBookingMeta, type ServiceSlug } from "@/data/serviceBase";
import englishServices from "@/messages/en/servicesData";
import { DEFAULT_CURRENCY } from "@/modules/clinic/constants";
import { InvalidStateError } from "@/modules/clinic/constants/errors";

// Turns a catalog slug into the numbers an Appointment stores. There is no
// Service table by design (CLAUDE.md), so this file is the single seam between
// display-shaped catalog data ("$110.00", "60min") and booking-shaped data
// (11000 cents, 60 minutes).
//
// The snapshot is read ONCE, at booking time, and written onto the row. A later
// price change in serviceBase.ts must never rewrite what a past client agreed to.

export interface ServiceSnapshot {
  serviceSlug: ServiceSlug;
  /** English on purpose: an internal record, not display copy. The UI translates. */
  serviceNameEn: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
}

/** "$110.00" → 11000. Integer cents only — never floats (paymentSchema.ts). */
function parsePriceToCents(price: string): number {
  const numeric = Number(price.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(numeric)) {
    throw new InvalidStateError(`Catalog price "${price}" is not a number`);
  }
  return Math.round(numeric * 100);
}

/** "60min" → 60. */
function parseDurationToMinutes(durationKey: string): number {
  const minutes = Number.parseInt(durationKey, 10);
  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new InvalidStateError(`Catalog duration "${durationKey}" is not a minute count`);
  }
  return minutes;
}

/**
 * The English title lives in the message bundle rather than `serviceBase.ts`.
 * Imported statically instead of through `getTranslations` because a snapshot
 * must not depend on the locale the client happened to book in — a French
 * booking and an English booking record the same treatment name.
 */
function englishTitleFor(slug: ServiceSlug): string {
  const entry = englishServices[slug];
  if (!entry) throw new InvalidStateError(`No English copy for service "${slug}"`);
  return entry.title;
}

export function getServiceSnapshot(slug: ServiceSlug): ServiceSnapshot {
  const meta = serviceBookingMeta[slug];
  if (!meta) throw new InvalidStateError(`Unknown service slug "${slug}"`);

  return {
    serviceSlug: slug,
    serviceNameEn: englishTitleFor(slug),
    durationMinutes: parseDurationToMinutes(meta.durationKey),
    priceCents: parsePriceToCents(meta.price),
    currency: DEFAULT_CURRENCY,
  };
}
