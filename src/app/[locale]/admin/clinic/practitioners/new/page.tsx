import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import * as practitionerAdminService from "@/modules/clinic/services/practitionerAdminService";
import PractitionerForm from "@/modules/clinic/components/admin/PractitionerForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New therapist · Admin" };

export default async function NewPractitionerPage() {
  await requireRole("admin");
  const serviceOptions = practitionerAdminService.listCatalogServiceOptions();

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/admin/clinic/practitioners"
          className="text-sm font-medium text-brand-forest hover:text-brand-700"
        >
          ← Back to therapists
        </Link>
        <h1 className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">New therapist</h1>
        <p className="mt-2 text-stone-600">
          Works at Hymus. After saving, set their weekly hours so they appear on the booking page.
        </p>
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <PractitionerForm mode="create" serviceOptions={serviceOptions} />
      </div>
    </div>
  );
}
