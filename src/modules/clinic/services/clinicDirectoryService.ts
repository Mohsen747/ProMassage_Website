import { SERVICE_SLUGS, type ServiceSlug } from "@/data/serviceBase";
import type { Location } from "@/modules/clinic/types/location";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import * as locationRepository from "@/modules/clinic/repositories/locationRepository";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import { NotFoundError } from "@/modules/clinic/constants/errors";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";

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

/** A therapist plus the treatments they offer. Mirrors `BookingPractitioner`. */
export interface DirectoryPractitioner {
  id: string;
  firstName: string;
  lastName: string;
  bio: string | null;
  serviceSlugs: ServiceSlug[];
}

/** Display copy for one treatment. Mirrors `ServiceOption`. */
export interface DirectoryService {
  slug: ServiceSlug;
  title: string;
  priceCents: number;
  durationMinutes: number;
}

export interface BookingDirectory {
  locationId: string;
  locationName: string;
  address: string;
  timezone: string;
  practitioners: DirectoryPractitioner[];
  services: Record<string, DirectoryService>;
}

/**
 * Everything the booking picker needs, resolved in one place for both `/book`
 * and the booking sheet. Each practitioner's offered slugs are already narrowed
 * to the catalog by `getPractitionerServiceSlugs`, so the snapshot lookup below
 * cannot throw on an unknown slug.
 */
export async function getBookingDirectory(): Promise<BookingDirectory> {
  const location = await getHymusLocation();
  const practitioners = await listBookablePractitioners(location.id);

  const services: Record<string, DirectoryService> = {};
  const withServices: DirectoryPractitioner[] = [];

  for (const practitioner of practitioners) {
    const serviceSlugs = await getPractitionerServiceSlugs(practitioner.id);

    for (const slug of serviceSlugs) {
      if (services[slug]) continue;
      const snapshot = getServiceSnapshot(slug);
      services[slug] = {
        slug,
        title: snapshot.serviceNameEn,
        priceCents: snapshot.priceCents,
        durationMinutes: snapshot.durationMinutes,
      };
    }

    withServices.push({
      id: practitioner.id,
      firstName: practitioner.firstName,
      lastName: practitioner.lastName,
      bio: practitioner.bio,
      serviceSlugs,
    });
  }

  return {
    locationId: location.id,
    locationName: location.name,
    address: `${location.addressLine1}, ${location.city} ${location.postalCode}`,
    timezone: location.timezone,
    practitioners: withServices,
    services,
  };
}
