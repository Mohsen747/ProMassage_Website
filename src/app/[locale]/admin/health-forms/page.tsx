import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import Button from "@/components/ui/Button";
import * as healthFormService from "@/modules/health/services/healthFormService";

// Admin index of health intake forms. Lists identity only — health answers are
// shown solely on the single-submission page.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Health forms · Admin", robots: { index: false } };

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  dateStyle: "medium",
  timeStyle: "short",
});

export default async function AdminHealthFormsPage() {
  await requireRole("admin");
  const submissions = await healthFormService.listHealthForms();

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Health forms</h1>
          <p className="mt-2 text-stone-600">Confidential. Open a form only when you need it for a client&apos;s care.</p>
        </div>
        <Button href="/admin/health-forms/qr" variant="outlineStone">
          Print QR code
        </Button>
      </header>

      {submissions.length === 0 ? (
        <p className="rounded-xl border border-stone-200 bg-white p-8 text-center text-stone-600 shadow-sm">
          No health forms yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-stone-100 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {submissions.map((submission) => (
                <tr key={submission.id}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/health-forms/${submission.id}`} className="font-medium text-brand-forest hover:text-brand-700">
                      {submission.firstName} {submission.lastName}
                    </Link>
                    <div className="text-xs text-stone-500">{submission.email}</div>
                  </td>
                  <td className="px-4 py-3 text-stone-700">{dateFormat.format(submission.createdAt)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        submission.status === "new" ? "bg-amber-100 text-amber-800" : "bg-brand-100 text-brand-700"
                      }`}
                    >
                      {submission.status === "new" ? "New" : "Reviewed"}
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
