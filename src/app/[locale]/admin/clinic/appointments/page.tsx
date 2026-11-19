import type { Metadata } from "next";
import { requireRole } from "@/shared/auth/session";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import { localMinutesToUtc, parseCalendarDate } from "@/modules/clinic/services/slotMath";
import AppointmentStatusActions from "@/modules/clinic/components/admin/AppointmentStatusActions";
import {
  APPOINTMENT_STATUS_CLASS,
  APPOINTMENT_STATUS_LABEL,
  formatCalendarDate,
  formatPrice,
  formatTime,
  shiftCalendarDate,
  todayInTimezone,
} from "@/modules/clinic/components/formatBooking";

// Day sheet for the Hymus location — one local day at a time, optionally
// narrowed to one therapist. Cancelled appointments are excluded by the
// repository, so this is the list of people actually expected that day.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Clinic day sheet · Admin" };

interface PageProps {
  searchParams: { date?: string; practitionerId?: string };
}

/**
 * UTC bounds of one local calendar day: local midnight to the next local
 * midnight. On the rare date where local midnight does not exist (a
 * spring-forward at 00:00, as in some southern-hemisphere zones), the first
 * minute that does exist is used instead — the alternative is a query with no
 * lower bound.
 */
function localDayStart(date: string, timezone: string): Date {
  const parsed = parseCalendarDate(date);
  for (let minute = 0; minute <= 180; minute += 15) {
    const instant = localMinutesToUtc(parsed, minute, timezone);
    if (instant) return instant;
  }
  return new Date(`${date}T00:00:00Z`);
}

export default async function AdminClinicAppointmentsPage({ searchParams }: PageProps) {
  await requireRole("admin");

  const location = await clinicDirectoryService.getHymusLocation();
  const practitioners = await clinicDirectoryService.listBookablePractitioners(location.id);

  const date = searchParams.date ?? todayInTimezone(location.timezone);
  const practitionerId = searchParams.practitionerId || undefined;

  const from = localDayStart(date, location.timezone);
  const to = localDayStart(shiftCalendarDate(date, 1), location.timezone);

  // Called directly rather than through `listAppointmentsAction`: this is a
  // server component, so the action would only add a serialization hop. The
  // action exists for client callers; both go through the same service.
  const appointments = await appointmentService.listAppointments({
    locationId: location.id,
    ...(practitionerId ? { practitionerId } : {}),
    from,
    to,
  });

  const practitionerName = new Map(
    practitioners.map((entry) => [entry.id, `${entry.firstName} ${entry.lastName}`])
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Day sheet</h1>
        <p className="mt-2 text-stone-600">
          {location.name} · {formatCalendarDate(date)} · {appointments.length}{" "}
          {appointments.length === 1 ? "appointment" : "appointments"}
        </p>
      </header>

      <form method="get" className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-600" htmlFor="date">
            Date
          </label>
          <input
            id="date"
            name="date"
            type="date"
            defaultValue={date}
            className="rounded-sm border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div>
          <label
            className="mb-1.5 block text-xs font-medium text-stone-600"
            htmlFor="practitionerId"
          >
            Therapist
          </label>
          <select
            id="practitionerId"
            name="practitionerId"
            defaultValue={practitionerId ?? ""}
            className="rounded-sm border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All therapists</option>
            {practitioners.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.firstName} {entry.lastName}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="rounded-sm bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          Show
        </button>
      </form>

      {appointments.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          Nothing booked for this day.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 text-left text-stone-500">
                <th className="px-5 py-3 font-medium">Time</th>
                <th className="px-5 py-3 font-medium">Client</th>
                <th className="px-5 py-3 font-medium">Treatment</th>
                <th className="px-5 py-3 font-medium">Therapist</th>
                <th className="px-5 py-3 font-medium">Price</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {appointments.map((appointment) => (
                <tr key={appointment.id} className="align-top text-stone-700">
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-stone-900">
                    {formatTime(appointment.startsAt, location.timezone)}
                    <span className="block text-xs font-normal text-stone-500">
                      to {formatTime(appointment.endsAt, location.timezone)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-medium text-stone-900">
                      {appointment.clientFirstName} {appointment.clientLastName}
                    </span>
                    <a
                      href={`tel:${appointment.clientPhone}`}
                      className="block text-xs text-brand-forest hover:underline"
                    >
                      {appointment.clientPhone}
                    </a>
                    <a
                      href={`mailto:${appointment.clientEmail}`}
                      className="block text-xs text-brand-forest hover:underline"
                    >
                      {appointment.clientEmail}
                    </a>
                    {appointment.clientNotes ? (
                      <span className="mt-1 block max-w-xs text-xs italic text-stone-500">
                        {appointment.clientNotes}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3">
                    {appointment.serviceNameEn}
                    <span className="block text-xs text-stone-500">
                      {appointment.durationMinutes} min
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {practitionerName.get(appointment.practitionerId) ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {formatPrice(appointment.priceCents, appointment.currency)}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${APPOINTMENT_STATUS_CLASS[appointment.status]}`}
                    >
                      {APPOINTMENT_STATUS_LABEL[appointment.status]}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <AppointmentStatusActions
                      appointmentId={appointment.id}
                      status={appointment.status}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
