import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import ClinicPageHeader from "@/components/layout/ClinicPageHeader";
import CancelBookingForm from "@/modules/clinic/components/CancelBookingForm";
import { previewCancellationAction } from "@/modules/clinic/server/actions/cancellationActions";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import {
  formatDateLong,
  formatTime,
} from "@/modules/clinic/components/formatBooking";

// Self-serve cancellation reached from the emailed link. The 64-hex token is
// the entire credential — no login on this path by design.
//
// The service exposes its verdict as a PREVIEW as well as enforcing it on
// submit, so a client who clicks a stale link gets an explanation here rather
// than a failure after pressing the button.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cancel your appointment",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: { locale: string; token: string };
}

export default async function CancelBookingPage({ params: { token } }: PageProps) {
  const result = await previewCancellationAction({ cancellationToken: token });

  // A malformed token, an unknown one and a deleted appointment are one answer:
  // the token is a credential, so this must not reveal which it was.
  if (!result.ok) notFound();

  const { appointment, canCancel, reason } = result.data;
  const alreadyCancelled = appointment.status === "cancelled";

  // `CancellationPreview` carries the appointment but not its location, and the
  // service layer has no "timezone for appointment" read to add without touching
  // frozen files. Hymus is the only bookable location (module README), so its
  // zone is the appointment's zone.
  const { timezone } = await clinicDirectoryService.getHymusLocation();

  return (
    <>
      <ClinicPageHeader
        eyebrow="Your appointment"
        title={alreadyCancelled ? "Already cancelled" : "Cancel your appointment"}
        subtitle={
          alreadyCancelled
            ? "This appointment is no longer scheduled — there's nothing left to cancel."
            : "Please confirm the appointment below before cancelling."
        }
      />

      <section className="bg-brand-50 py-16 md:py-24">
        <div className="mx-auto max-w-xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
            <div className="mb-8 rounded-sm border border-stone-200 bg-stone-50 px-4 py-4">
              <p className="text-sm font-semibold text-stone-900">
                {appointment.serviceNameEn}
              </p>
              <p className="mt-1 text-sm text-stone-700">
                {formatDateLong(appointment.startsAt, timezone)}
              </p>
              <p className="mt-1 text-sm text-stone-700">
                {formatTime(appointment.startsAt, timezone)} –{" "}
                {formatTime(appointment.endsAt, timezone)}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Confirmation code {appointment.confirmationCode}
              </p>
            </div>

            {canCancel ? (
              <CancelBookingForm cancellationToken={token} />
            ) : (
              <div
                role="status"
                className="rounded-sm border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900"
              >
                <p className="font-semibold">This appointment can&apos;t be cancelled online.</p>
                <p className="mt-1">{reason}</p>
              </div>
            )}
          </div>

          <p className="mt-8 text-center">
            <Link
              href={`/book/confirmation/${appointment.confirmationCode}`}
              className="text-sm font-medium text-brand-forest hover:text-brand-700"
            >
              View booking details
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
