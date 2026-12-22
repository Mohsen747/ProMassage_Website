import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import * as practitionerAdminService from "@/modules/clinic/services/practitionerAdminService";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import { NotFoundError } from "@/modules/clinic/constants/errors";
import { formatCalendarDate, todayInTimezone } from "@/modules/clinic/components/formatBooking";
import {
  READINESS_CLASS,
  READINESS_LABEL,
  formatShift,
} from "@/modules/clinic/components/admin/scheduleFormat";
import PractitionerForm from "@/modules/clinic/components/admin/PractitionerForm";
import WeeklyHoursEditor from "@/modules/clinic/components/admin/WeeklyHoursEditor";
import TimeOffForm from "@/modules/clinic/components/admin/TimeOffForm";
import TimeOffRemoveButton from "@/modules/clinic/components/admin/TimeOffRemoveButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Therapist · Admin" };

interface PageProps {
  params: { id: string };
}

const cardClass = "rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8";

export default async function PractitionerDetailPage({ params: { id } }: PageProps) {
  await requireRole("admin");
  const location = await clinicDirectoryService.getHymusLocation();
  const today = todayInTimezone(location.timezone);

  const detail = await practitionerAdminService.getPractitionerDetail(id, today).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!detail) notFound();

  const { practitioner, serviceSlugs, weeklyRules, upcomingTimeOff, readiness } = detail;
  const serviceOptions = practitionerAdminService.listCatalogServiceOptions();

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/clinic/practitioners" className="text-sm font-medium text-brand-forest hover:text-brand-700">
          ← Back to therapists
        </Link>
        <h1 className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">
          {practitioner.firstName} {practitioner.lastName}
        </h1>
        <p className="mt-2">
          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${READINESS_CLASS[readiness]}`}>
            {READINESS_LABEL[readiness]}
          </span>
        </p>
      </div>

      <section className={cardClass} aria-labelledby="details-heading">
        <h2 id="details-heading" className="mb-6 font-serif text-2xl text-stone-900">Details</h2>
        <PractitionerForm
          mode="edit"
          practitionerId={practitioner.id}
          serviceOptions={serviceOptions}
          defaults={{
            firstName: practitioner.firstName,
            lastName: practitioner.lastName,
            email: practitioner.email,
            bio: practitioner.bio ?? "",
            bufferMinutes: practitioner.bufferMinutes,
            isActive: practitioner.isActive,
            serviceSlugs,
          }}
        />
      </section>

      <section className={cardClass} aria-labelledby="hours-heading">
        <h2 id="hours-heading" className="mb-2 font-serif text-2xl text-stone-900">Weekly hours at {location.name}</h2>
        <p className="mb-6 text-sm text-stone-600">
          Times are local ({location.timezone}). Saving replaces the whole weekly pattern; booked
          appointments are never changed.
        </p>
        <WeeklyHoursEditor
          practitionerId={practitioner.id}
          initialShifts={weeklyRules
            .filter((rule) => rule.effectiveFrom === null && rule.effectiveUntil === null)
            .map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute }))}
        />
      </section>

      <section className={cardClass} aria-labelledby="timeoff-heading">
        <h2 id="timeoff-heading" className="mb-6 font-serif text-2xl text-stone-900">Time off and extra shifts</h2>
        {upcomingTimeOff.length === 0 ? (
          <p className="mb-6 text-sm text-stone-500">Nothing scheduled from today onward.</p>
        ) : (
          <ul className="mb-6 divide-y divide-stone-100">
            {upcomingTimeOff.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="text-stone-800">
                  <span className="font-medium">{formatCalendarDate(entry.date.toISOString().slice(0, 10))}</span>
                  {" · "}
                  {entry.kind === "extra" ? "Extra shift" : "Time off"}
                  {" · "}
                  {entry.startMinute !== null && entry.endMinute !== null
                    ? formatShift(entry.startMinute, entry.endMinute)
                    : "All day"}
                  {entry.note ? <span className="text-stone-500"> — {entry.note}</span> : null}
                </span>
                <TimeOffRemoveButton practitionerId={practitioner.id} exceptionId={entry.id} />
              </li>
            ))}
          </ul>
        )}
        <TimeOffForm practitionerId={practitioner.id} minDate={today} />
      </section>
    </div>
  );
}
