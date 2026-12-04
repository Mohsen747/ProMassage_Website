"use client";

import type { FormEvent } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import FormAlert from "@/shared/auth/FormAlert";
import HoneypotField from "@/shared/abuse/HoneypotField";
import HealthFieldInput from "@/modules/health/components/HealthFieldInput";
import { useHealthIntakeForm } from "@/modules/health/hooks/useHealthIntakeForm";
import { pickText } from "@/modules/health/services/healthFormDisplay";
import {
  HEALTH_CONSENT_STATEMENTS,
  HEALTH_FORM_SECTIONS,
  SIGNATURE_LABEL,
} from "@/modules/health/config/healthFormFields";
import { CONSENTS_KEY, SIGNATURE_KEY } from "@/modules/health/validators/healthFormSchema";

// The public health intake form, rendered entirely from the field config.
// Questions are bilingual (FA on /fa, EN elsewhere); page chrome is translated
// through next-intl in all three locales.

interface Props {
  locale: string;
}

const ERROR_CODES = ["required", "invalid", "tooLong", "consent", "signature"] as const;
type ErrorCode = (typeof ERROR_CODES)[number];

function isErrorCode(code: string): code is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(code);
}

export default function HealthIntakeForm({ locale }: Props) {
  const t = useTranslations("healthForm");
  const form = useHealthIntakeForm();

  const errorText = (key: string): string | null => {
    const code = form.fieldErrors[key];
    if (!code) return null;
    return isErrorCode(code) ? t(`errors.${code}`) : t("errors.invalid");
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    form.submit();
  }

  if (form.submitted) {
    return (
      <div className="rounded-sm border border-brand-200 bg-brand-50 p-8 text-center" role="status">
        <p className="mb-2 text-lg font-medium text-brand-800">{t("successTitle")}</p>
        <p className="text-sm text-stone-600">{t("successBody")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="relative space-y-10" noValidate>
      <HoneypotField inputRef={form.honeypotRef} />
      <p className="text-sm text-stone-500">{t("requiredHint")}</p>
      {form.formError ? (
        <FormAlert tone="error">{form.formError === "summary" ? t("errorSummary") : (form.serverMessage ?? t("genericError"))}</FormAlert>
      ) : null}

      {HEALTH_FORM_SECTIONS.map((section) => (
        <section key={section.id} aria-labelledby={`section-${section.id}`} className="space-y-5">
          <h2 id={`section-${section.id}`} className="border-b border-stone-200 pb-2 font-serif text-2xl text-stone-900">
            {pickText(section.title, locale)}
          </h2>
          {section.fields.filter(form.isVisible).map((field) => (
            <HealthFieldInput
              key={field.id}
              field={field}
              locale={locale}
              value={form.values[field.id]}
              errorText={errorText(field.id)}
              onChange={(value) => form.setValue(field.id, value)}
              onToggle={(option) => form.toggleOption(field.id, option)}
            />
          ))}
        </section>
      ))}

      <section aria-labelledby="section-consent" className="space-y-4">
        <h2 id="section-consent" className="border-b border-stone-200 pb-2 font-serif text-2xl text-stone-900">
          {t("consentHeading")}
        </h2>
        {HEALTH_CONSENT_STATEMENTS.map((statement) => (
          <label key={statement.id} className="flex items-start gap-3 text-sm leading-relaxed text-stone-700">
            <input
              type="checkbox"
              checked={form.consents.includes(statement.id)}
              onChange={() => form.toggleConsent(statement.id)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
            />
            {pickText(statement.text, locale)}
          </label>
        ))}
        {errorText(CONSENTS_KEY) ? <span className="block text-xs text-red-600">{errorText(CONSENTS_KEY)}</span> : null}

        <div>
          <label htmlFor="signatureName" className="mb-1.5 block text-sm font-medium text-stone-700">
            {pickText(SIGNATURE_LABEL, locale)} <span className="text-brand-600">*</span>
          </label>
          <input
            id="signatureName"
            value={form.signature}
            maxLength={120}
            autoComplete="name"
            onChange={(event) => form.setSignature(event.target.value)}
            className="w-full rounded-sm border border-stone-300 bg-white px-4 py-3 font-serif text-lg italic text-stone-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          {errorText(SIGNATURE_KEY) ? (
            <span className="mt-1.5 block text-xs text-red-600">{errorText(SIGNATURE_KEY)}</span>
          ) : null}
        </div>
      </section>

      <Button type="submit" variant="primary" size="block" disabled={form.pending}>
        {form.pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
