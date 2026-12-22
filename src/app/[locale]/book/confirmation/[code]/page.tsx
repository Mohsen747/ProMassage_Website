import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import ClinicPageHeader from "@/components/layout/ClinicPageHeader";
import { lookupBookingAction } from "@/modules/clinic/server/actions/bookingActions";
import {
  APPOINTMENT_STATUS_LABEL,
  formatDateLong,
  formatPrice,
  formatTime,
} from "@/modules/clinic/components/formatBooking";

// Public confirmation page. The 8-character code IS the credential — there is
// no login on this path — so it shows the appointment and nothing else about
// the client that they did not already provide.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: { locale: string; code: string };
}

const rowLabelClass = "text-xs font-semibold uppercase tracking-widest text-stone-500";
const rowValueClass = "mt-1 text-sm text-stone-900";

export default async function BookingConfirmationPage({ params: { code } }: PageProps) {
  const result = await lookupBookingAction(code);

  // A malformed code and an unknown one are the same answer on purpose: this
  // page must not confirm which codes exist.
  if (!result.ok) notFound();

  const { appointment, payment, practitionerName, locationName, locationAddress, timezone } =
    result.data;
  const cancelled = appointment.status === "cancelled";
  const cancellable = appointment.status === "confirmed";

  return (
    <>
      <ClinicPageHeader
        eyebrow={cancelled ? "Cancelled" : "Booking confirmed"}
        title={cancelled ? "This appointment was cancelled" : "You're booked"}
        subtitle={
          cancelled
            ? "This appointment is no longer scheduled. You're welcome to book another time whenever you're ready."
            : "We've saved your spot. Keep your confirmation code — you'll need it if you want to look this up again."
        }
      />

      <section className="bg-brand-50 py-16 md:py-24">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
            <div className="mb-8 border-b border-stone-100 pb-6">
              <p className={rowLabelClass}>Confirmation code</p>
              <p className="mt-1 font-serif text-3xl tracking-[0.2em] text-stone-900">
                {appointment.confirmationCode}
              </p>
            </div>

            <dl className="grid gap-6 sm:grid-cols-2">
              <div>
                <dt className={rowLabelClass}>Treatment</dt>
                <dd className={rowValueClass}>
                  {appointment.serviceNameEn}
                  <span className="block text-stone-500">
                    {appointment.durationMinutes} minutes
                  </span>
                </dd>
              </div>

              <div>
                <dt className={rowLabelClass}>Therapist</dt>
                <dd className={rowValueClass}>{practitionerName}</dd>
              </div>

              <div>
                <dt className={rowLabelClass}>When</dt>
                <dd className={rowValueClass}>
                  {formatDateLong(appointment.startsAt, timezone)}
                  <span className="block">
                    {formatTime(appointment.startsAt, timezone)} –{" "}
                    {formatTime(appointment.endsAt, timezone)}
                  </span>
                </dd>
              </div>

              <div>
                <dt className={rowLabelClass}>Where</dt>
                <dd className={rowValueClass}>
                  {locationName}
                  <span className="block text-stone-500">{locationAddress}</span>
                </dd>
              </div>

              <div>
                <dt className={rowLabelClass}>Status</dt>
                <dd className={rowValueClass}>{APPOINTMENT_STATUS_LABEL[appointment.status]}</dd>
              </div>

              <div>
                <dt className={rowLabelClass}>To pay at the clinic</dt>
                <dd className={rowValueClass}>
                  {formatPrice(payment.amountCents, payment.currency)}
                </dd>
              </div>
            </dl>

            {appointment.clientNotes ? (
              <div className="mt-8 border-t border-stone-100 pt-6">
                <p className={rowLabelClass}>Your notes</p>
                <p className="mt-1 text-sm leading-relaxed text-stone-700">
                  {appointment.clientNotes}
                </p>
              </div>
            ) : null}

            {cancellable ? (
              <div className="mt-8 border-t border-stone-100 pt-6">
                <p className="text-sm text-stone-600">
                  Need to change your plans? You can cancel online up to 24 hours before your
                  appointment — after that, please call the clinic.
                </p>
                {/*
                  The cancel link carries the appointment's own token. Anyone who
                  can read this page already reached it with the confirmation
                  code, and the page shows them the full booking either way, so
                  this grants no access the code did not already imply.
                */}
                <Link
                  href={`/book/cancel/${appointment.cancellationToken}`}
                  className="mt-3 inline-block text-sm font-medium text-red-600 hover:text-red-700"
                >
                  Cancel this appointment
                </Link>
              </div>
            ) : null}
          </div>

          <p className="mt-8 text-center">
            <Link
              href="/book"
              className="text-sm font-medium text-brand-forest hover:text-brand-700"
            >
              Book another appointment
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
