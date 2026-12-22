import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import Button from "@/components/ui/Button";
import * as practitionerAdminService from "@/modules/clinic/services/practitionerAdminService";
import {
  READINESS_CLASS,
  READINESS_LABEL,
} from "@/modules/clinic/components/admin/scheduleFormat";

// Therapists at Hymus and whether each one can actually be booked online. A
// therapist appears in the public picker only when active, offering at least
// one treatment, and holding at least one weekly shift.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Therapists · Admin" };

export default async function AdminPractitionersPage() {
  await requireRole("admin");
  const summaries = await practitionerAdminService.listPractitionersForAdmin();

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Therapists</h1>
          <p className="mt-2 text-stone-600">
            Who can be booked at Hymus, what they offer, and their hours.
          </p>
        </div>
        <Button href="/admin/clinic/practitioners/new" variant="primary">
          Add therapist
        </Button>
      </header>

      {summaries.length === 0 ? (
        <p className="rounded-xl border border-stone-200 bg-white p-8 text-center text-stone-600 shadow-sm">
          No therapists yet. Add one, then set their weekly hours so clients can book.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-stone-100 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Treatments</th>
                <th className="px-4 py-3">Weekly shifts</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {summaries.map(({ practitioner, serviceSlugs, weeklyShiftCount, readiness }) => (
                <tr key={practitioner.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/clinic/practitioners/${practitioner.id}`}
                      className="font-medium text-brand-forest hover:text-brand-700"
                    >
                      {practitioner.firstName} {practitioner.lastName}
                    </Link>
                    <div className="text-xs text-stone-500">{practitioner.email}</div>
                  </td>
                  <td className="px-4 py-3 text-stone-700">{serviceSlugs.length}</td>
                  <td className="px-4 py-3 text-stone-700">{weeklyShiftCount}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${READINESS_CLASS[readiness]}`}>
                      {READINESS_LABEL[readiness]}
                    </span>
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
