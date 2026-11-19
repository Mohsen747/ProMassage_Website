"use server";

import { z } from "zod";
import type { ServiceSlug } from "@/data/serviceBase";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";

// Everything the booking picker needs before it can ask an availability
// question. `/book` resolves this server-side during render; the booking sheet
// cannot — it is mounted in the Navbar on every page, so loading it eagerly
// would put three queries on every page view. This action lets the sheet fetch
// it lazily, the moment someone actually picks Pointe-Claire.

/** A therapist plus the treatments they offer. Mirrors `BookingPractitioner`. */
export interface DirectoryPractitioner {
  id: string;
  firstName: string;
  lastName: string;
  bio: string | null;
  serviceSlugs: ServiceSlug[];
}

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

export async function getBookingDirectoryAction(): Promise<ActionResult<BookingDirectory>> {
  return runAction({
    // No input to validate, but the wrapper is still the single place errors and
    // result shape are decided, so the action goes through it with a trivial schema.
    schema: z.undefined(),
    input: undefined,
    handler: async () => {
      const location = await clinicDirectoryService.getHymusLocation();
      const practitioners = await clinicDirectoryService.listBookablePractitioners(location.id);

      const services: Record<string, DirectoryService> = {};
      const withServices: DirectoryPractitioner[] = [];

      for (const practitioner of practitioners) {
        const serviceSlugs = await clinicDirectoryService.getPractitionerServiceSlugs(
          practitioner.id
        );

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
    },
  });
}
