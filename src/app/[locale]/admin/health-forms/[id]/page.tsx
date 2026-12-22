import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import * as healthFormService from "@/modules/health/services/healthFormService";
import { buildAnswerSections, listConsentTexts } from "@/modules/health/services/healthFormDisplay";
import { NotFoundError } from "@/modules/health/constants/errors";
import { idSchema } from "@/shared/validators/common";
import MarkReviewedButton from "@/modules/health/components/admin/MarkReviewedButton";

// One health intake form (SENSITIVE). Admin-only, never cached, not indexed.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Health form · Admin", robots: { index: false } };

interface PageProps {
  params: { id: string };
}

const dateTime = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  dateStyle: "long",
  timeStyle: "short",
});

const cardClass = "rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8";

interface DetailRowProps {
  label: string;
  value: string;
}

function DetailRow({ label, value }: DetailRowProps) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-3">
      <dt className="text-sm text-stone-500">{label}</dt>
      <dd className="whitespace-pre-wrap text-sm text-stone-900 sm:col-span-2">{value}</dd>
    </div>
  );
}

export default async function AdminHealthFormPage({ params: { id } }: PageProps) {
  await requireRole("admin");
  if (!idSchema.safeParse(id).success) notFound();

  const submission = await healthFormService.getHealthForm(id).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!submission) notFound();

  const sections = buildAnswerSections(submission.answers);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/health-forms" className="text-sm font-medium text-brand-forest hover:text-brand-700">
          ← Back to health forms
        </Link>
        <h1 className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">
          {submission.firstName} {submission.lastName}
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Submitted {dateTime.format(submission.createdAt)} · form version {submission.formVersion} · language{" "}
          {submission.locale.toUpperCase()}
        </p>
      </div>

      <section className={cardClass} aria-labelledby="identity-heading">
        <h2 id="identity-heading" className="mb-4 font-serif text-2xl text-stone-900">Client</h2>
        <dl className="divide-y divide-stone-100">
          <DetailRow label="Date of birth" value={submission.dateOfBirth} />
          <DetailRow label="Phone" value={submission.phone} />
          <DetailRow label="Email" value={submission.email} />
        </dl>
      </section>

      {sections.map((section) => (
        <section key={section.title} className={cardClass}>
          <h2 className="mb-4 font-serif text-2xl text-stone-900">{section.title}</h2>
          <dl className="divide-y divide-stone-100">
            {section.rows.map((row) => (
              <DetailRow key={row.fieldId} label={row.label} value={row.value} />
            ))}
          </dl>
        </section>
      ))}

      <section className={cardClass} aria-labelledby="consent-heading">
        <h2 id="consent-heading" className="mb-4 font-serif text-2xl text-stone-900">Consent</h2>
        <ul className="mb-4 list-disc space-y-2 ps-5 text-sm text-stone-700">
          {listConsentTexts().map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p className="text-sm text-stone-700">
          Accepted and signed as <span className="font-serif italic">{submission.signatureName}</span> on{" "}
          {dateTime.format(submission.signedAt)}.
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Consent text shown is the current version; the client saw version {submission.formVersion}.
        </p>
      </section>

      <section className={cardClass}>
        {submission.status === "reviewed" && submission.reviewedAt ? (
          <p className="text-sm text-stone-700">Reviewed on {dateTime.format(submission.reviewedAt)}.</p>
        ) : (
          <MarkReviewedButton submissionId={submission.id} />
        )}
      </section>
    </div>
  );
}
