import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import ClinicPageHeader from "@/components/layout/ClinicPageHeader";
import HealthIntakeForm from "@/modules/health/components/HealthIntakeForm";
import { isHealthFormEnabled } from "@/modules/health/config/launchFlag";

// Public client health form, opened from the QR code at the clinic. Not linked
// from the navigation and kept out of search results (noindex, not in sitemap).
// Until HEALTH_FORM_ENABLED=true it shows a neutral "coming soon" notice instead
// (launch guard, see docs/health-form-launch-checklist.md).

// Read the launch flag per request, so flipping it needs no rebuild.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "healthForm" });
  return {
    title: t("meta.title"),
    description: t("meta.description"),
    robots: { index: false, follow: false },
  };
}

interface PageProps {
  params: { locale: string };
}

export default async function HealthFormPage({ params: { locale } }: PageProps) {
  const t = await getTranslations("healthForm");

  if (!isHealthFormEnabled()) {
    return (
      <ClinicPageHeader eyebrow={t("eyebrow")} title={t("comingSoon.title")} subtitle={t("comingSoon.body")} />
    );
  }

  return (
    <>
      <ClinicPageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("intro")} />
      <section className="bg-white py-12 md:py-20">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
          <p className="mb-8 rounded-sm border-s-4 border-brand-500 bg-brand-50 px-4 py-3 text-sm text-stone-700">
            {t("privacyNote")}
          </p>
          <HealthIntakeForm locale={locale} />
        </div>
      </section>
    </>
  );
}
