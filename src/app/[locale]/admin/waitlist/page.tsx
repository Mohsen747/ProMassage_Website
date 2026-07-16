import type { Metadata } from "next";
import { requireRole } from "@/shared/auth/session";
import * as waitlistService from "@/modules/education/services/waitlistService";
import WaitlistStatusSelect from "@/modules/education/components/admin/WaitlistStatusSelect";
import { formatDate } from "@/modules/education/components/account/statusMeta";
import { programs } from "@/data/programs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Waitlist · Admin" };

const PROGRAM_NAME_BY_SLUG = new Map(programs.map((program) => [program.slug, program.name]));

export default async function AdminWaitlistPage() {
  await requireRole("admin");
  const entries = await waitlistService.listWaitlist();

  const programLabel = (slug: string | null): string =>
    slug ? PROGRAM_NAME_BY_SLUG.get(slug) ?? slug : "—";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Waitlist</h1>
        <p className="mt-2 text-stone-600">{entries.length} expressions of interest.</p>
      </header>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          No waitlist entries yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 text-left text-stone-500">
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Phone</th>
                <th className="px-5 py-3 font-medium">Program interest</th>
                <th className="px-5 py-3 font-medium">Submitted</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {entries.map((entry) => (
                <tr key={entry.id} className="text-stone-700">
                  <td className="px-5 py-3 font-medium text-stone-900">{entry.name}</td>
                  <td className="px-5 py-3">
                    <a href={`mailto:${entry.email}`} className="text-brand-forest hover:underline">
                      {entry.email}
                    </a>
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <a href={`tel:${entry.phone}`} className="text-brand-forest hover:underline">
                      {entry.phone}
                    </a>
                  </td>
                  <td className="px-5 py-3">{programLabel(entry.programSlug)}</td>
                  <td className="px-5 py-3 whitespace-nowrap">{formatDate(entry.createdAt)}</td>
                  <td className="px-5 py-3">
                    <WaitlistStatusSelect id={entry.id} status={entry.status} />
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
