import type { Metadata } from "next";
import ClinicPageHeader from "@/components/layout/ClinicPageHeader";
import BookingFlow, { type ServiceOption } from "@/modules/clinic/components/BookingFlow";
import type { BookingPractitioner } from "@/modules/clinic/hooks/useBookingFlow";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";

// Public booking page for the Hymus / Pointe-Claire location. Guest-only: no
// login, no account, no session — the client's own details are the record.
// Kirkland is not bookable here and stays on JaneApp (module README).
//
// English-only, matching every other DB-backed page in the project
// (/account, /admin, /academy/enroll/*) — i18n copy is a later pass.
//
// The sitewide Book Now sheet (components/booking) embeds this same BookingFlow
// after the client picks Pointe-Claire; this page is the direct-URL entry point
// to it. Not in siteConfig — `ctas.bookingUrl` stays the Kirkland JaneApp link.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a massage — Pointe-Claire",
  description:
    "Book an in-person massage at our Hymus location in Pointe-Claire. Choose your therapist, treatment and time.",
};

interface DirectoryData {
  locationId: string;
  locationName: string;
  address: string;
  timezone: string;
  practitioners: BookingPractitioner[];
  services: Record<string, ServiceOption>;
}

/**
 * Resolve everything the picker needs in one place. Each practitioner's offered
 * slugs are already narrowed to the catalog by the directory service, so the
 * snapshot lookup below cannot throw on an unknown slug.
 */
async function loadDirectory(): Promise<DirectoryData> {
  const location = await clinicDirectoryService.getHymusLocation();
  const practitioners = await clinicDirectoryService.listBookablePractitioners(location.id);

  const services: Record<string, ServiceOption> = {};
  const withServices: BookingPractitioner[] = [];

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
}

export default async function BookPage() {
  let directory: DirectoryData | null = null;

  // A missing location row or a database outage is an infrastructure problem,
  // not an empty state — fall back to the phone rather than a broken picker.
  try {
    directory = await loadDirectory();
  } catch {
    directory = null;
  }

  const bookable = directory !== null && directory.practitioners.length > 0;

  return (
    <>
      <ClinicPageHeader
        eyebrow="Pointe-Claire"
        title="Book your massage"
        subtitle="Choose your therapist, your treatment and a time that works. No payment is taken online — you settle at the clinic after your treatment."
      />

      <section className="bg-brand-50 py-16 md:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          {directory ? (
            <p className="mb-8 text-sm text-stone-600">
              <span className="font-semibold text-stone-900">{directory.locationName}</span> ·{" "}
              {directory.address}
            </p>
          ) : null}

          {bookable && directory ? (
            <BookingFlow
              locationId={directory.locationId}
              timezone={directory.timezone}
              practitioners={directory.practitioners}
              services={directory.services}
            />
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white p-8 text-sm text-stone-600 shadow-sm">
              <p className="font-semibold text-stone-900">
                Online booking is not available right now.
              </p>
              <p className="mt-2">
                Please call the clinic and we&apos;ll find you a time. We&apos;re sorry for the
                inconvenience.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
