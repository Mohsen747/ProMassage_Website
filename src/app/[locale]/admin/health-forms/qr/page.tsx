import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import { renderQrSvg } from "@/modules/health/server/qr/qrCode";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";
import { isHealthFormEnabled } from "@/modules/health/config/launchFlag";

// Printable QR codes that open the health form, one per form language. The URL
// comes from NEXT_PUBLIC_SITE_URL, so codes printed from production point at
// production; print from the live site, not from a local or preview build.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Health form QR · Admin", robots: { index: false } };

const VARIANTS = [
  { locale: "en", heading: "Health form (English)" },
  { locale: "fa", heading: "فرم سلامت (فارسی)" },
] as const;

export default async function HealthFormQrPage() {
  await requireRole("admin");

  // No codes while the form is closed, so nothing gets printed that leads to a
  // "coming soon" page — or, worse, to a form launched before the checklist.
  if (!isHealthFormEnabled()) {
    return (
      <div className="space-y-4">
        <Link href="/admin/health-forms" className="text-sm font-medium text-brand-forest hover:text-brand-700">
          ← Back to health forms
        </Link>
        <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Health form QR codes</h1>
        <p className="rounded-sm border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The public health form is switched off, so no QR codes are shown. It goes live when the
          environment variable <code>HEALTH_FORM_ENABLED</code> is set to <code>true</code>, after the
          launch checklist (<code>docs/health-form-launch-checklist.md</code>) is complete.
        </p>
      </div>
    );
  }

  const codes = await Promise.all(
    VARIANTS.map(async (variant) => {
      const url = getLocalizedSiteUrl("/health-form", variant.locale);
      return { ...variant, url, svg: await renderQrSvg(url) };
    })
  );

  return (
    <div className="space-y-8">
      <div className="print:hidden">
        <Link href="/admin/health-forms" className="text-sm font-medium text-brand-forest hover:text-brand-700">
          ← Back to health forms
        </Link>
        <h1 className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">Health form QR codes</h1>
        <p className="mt-2 text-stone-600">
          Print this page (Ctrl/Cmd + P) and place it at reception. Check the address under each code
          before printing.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {codes.map((code) => (
          <figure key={code.locale} className="rounded-xl border border-stone-200 bg-white p-6 text-center shadow-sm">
            <figcaption className="mb-4 font-serif text-xl text-stone-900" dir={code.locale === "fa" ? "rtl" : "ltr"}>
              {code.heading}
            </figcaption>
            {/* SVG generated server-side by the qrcode library from our own URL. */}
            <div className="mx-auto w-64" dangerouslySetInnerHTML={{ __html: code.svg }} />
            <p className="mt-4 break-all text-xs text-stone-500" dir="ltr">
              {code.url}
            </p>
          </figure>
        ))}
      </div>
    </div>
  );
}
