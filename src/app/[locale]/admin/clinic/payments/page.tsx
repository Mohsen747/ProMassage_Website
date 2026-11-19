import type { Metadata } from "next";
import { requireRole } from "@/shared/auth/session";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import * as bookingPaymentService from "@/modules/clinic/services/bookingPaymentService";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import type { Appointment } from "@/modules/clinic/types/appointment";
import RecordPaymentButton from "@/modules/clinic/components/admin/RecordPaymentButton";
import {
  formatDateTimeShort,
  formatPrice,
  PAYMENT_STATUS_LABEL,
} from "@/modules/clinic/components/formatBooking";

// Reconciliation: what is still owed for treatments that happened. v0 collects
// in person, so settling a row is an admin recording what came across the desk —
// there is no gateway and nothing to reconcile against.
//
// Payments for cancelled appointments are already excluded by the repository.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Clinic payments · Admin" };

export default async function AdminClinicPaymentsPage() {
  await requireRole("admin");

  const location = await clinicDirectoryService.getHymusLocation();
  const payments = await bookingPaymentService.listBookingPayments({ status: "pending" });
  const outstandingCents = await bookingPaymentService.sumOutstandingCents();

  // One appointment read per payment row. Accepted for v0 volume: the payment
  // rows carry no client or treatment detail, and widening the repository's
  // return shape would mean touching frozen files.
  const appointments = new Map<string, Appointment>();
  for (const payment of payments) {
    try {
      appointments.set(payment.appointmentId, await appointmentService.getAppointment(payment.appointmentId));
    } catch {
      // A payment whose appointment vanished is a data problem, not a reason to
      // fail the whole page — the row still renders with what it knows.
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Clinic payments</h1>
        <p className="mt-2 text-stone-600">
          {payments.length} unpaid {payments.length === 1 ? "booking" : "bookings"} ·{" "}
          <span className="font-semibold text-stone-900">
            {formatPrice(outstandingCents)} outstanding
          </span>
        </p>
      </header>

      {payments.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          Nothing outstanding — every booking is settled.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 text-left text-stone-500">
                <th className="px-5 py-3 font-medium">Client</th>
                <th className="px-5 py-3 font-medium">Treatment</th>
                <th className="px-5 py-3 font-medium">Appointment</th>
                <th className="px-5 py-3 font-medium">Amount</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Record</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {payments.map((payment) => {
                const appointment = appointments.get(payment.appointmentId);
                const amountLabel = formatPrice(payment.amountCents, payment.currency);

                return (
                  <tr key={payment.id} className="align-top text-stone-700">
                    <td className="px-5 py-3">
                      {appointment ? (
                        <>
                          <span className="font-medium text-stone-900">
                            {appointment.clientFirstName} {appointment.clientLastName}
                          </span>
                          <span className="block text-xs text-stone-500">
                            {appointment.confirmationCode}
                          </span>
                        </>
                      ) : (
                        <span className="text-stone-400">Unknown</span>
                      )}
                    </td>
                    <td className="px-5 py-3">{appointment?.serviceNameEn ?? "—"}</td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {appointment
                        ? formatDateTimeShort(appointment.startsAt, location.timezone)
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-stone-900">
                      {amountLabel}
                    </td>
                    <td className="px-5 py-3">
                      <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-700">
                        {PAYMENT_STATUS_LABEL[payment.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <RecordPaymentButton
                        appointmentId={payment.appointmentId}
                        amountLabel={amountLabel}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
