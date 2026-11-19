import { SERVICE_SLUGS, type ServiceSlug } from "@/data/serviceBase";
import type { Location } from "@/modules/clinic/types/location";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import * as locationRepository from "@/modules/clinic/repositories/locationRepository";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import { NotFoundError } from "@/modules/clinic/constants/errors";

// Read-only directory the booking UI needs before it can ask an availability
// question at all: which clinic, which therapists, which treatments each offers.
//
// `availabilityService` resolves the same triple internally (loadBookingContext)
// but keeps it private and returns slots, not lists — this file is the public
// read path for the pickers, and owns no policy of its own.

/** The one in-house location. Kirkland stays on JaneApp and has no row. */
export const HYMUS_LOCATION_SLUG = "hymus";

/**
 * Resolve the Hymus location. Throws rather than returning null: every booking
 * page is built on this row existing, so a missing/inactive one is a broken
 * deployment, not an empty state the UI should try to render.
 */
export async function getHymusLocation(): Promise<Location> {
  const location = await locationRepository.findLocationBySlug(HYMUS_LOCATION_SLUG);
  if (!location || !location.isActive) throw new NotFoundError("Location");
  return location;
}

/** Active therapists working at a location, for the booking page's picker. */
export async function listBookablePractitioners(locationId: string): Promise<Practitioner[]> {
  const practitioners = await practitionerRepository.findPractitionersByLocation(locationId);
  return practitioners.filter((practitioner) => practitioner.isActive);
}

/**
 * Treatments a therapist offers, narrowed to the catalog.
 *
 * The column is unconstrained (there is no Service table — see
 * `PractitionerService` in the schema), so a row naming a slug the catalog no
 * longer has is possible. Those are dropped here rather than surfaced: offering
 * a treatment with no price or duration would fail at booking time anyway.
 */
export async function getPractitionerServiceSlugs(
  practitionerId: string
): Promise<ServiceSlug[]> {
  const slugs = await practitionerRepository.findServiceSlugsByPractitioner(practitionerId);
  const catalog = new Set<string>(SERVICE_SLUGS);
  return slugs.filter((slug): slug is ServiceSlug => catalog.has(slug));
}
