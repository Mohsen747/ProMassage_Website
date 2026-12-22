"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { submitWaitlistAction } from "@/modules/crm/server/actions/waitlistActions";
import HoneypotField from "@/shared/abuse/HoneypotField";
import { useFormGuard } from "@/shared/abuse/useFormGuard";

interface WaitlistFormProps {
  programs: Array<{ slug: string; name: string }>;
}

const inputClass =
  "w-full rounded-lg border border-stone-200 px-4 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-brand-leaf focus:ring-1 focus:ring-brand-leaf";
const labelClass = "mb-1 block text-sm font-medium text-stone-700";
const fieldErrorClass = "mt-1 block text-xs text-red-600";

export default function WaitlistForm({ programs }: WaitlistFormProps) {
  const t = useTranslations("academySchedule");
  const [submitted, setSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { honeypotRef, guardFields } = useFormGuard();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const data = new FormData(event.currentTarget);
    const programSlug = String(data.get("programSlug") ?? "").trim();
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      ...(programSlug ? { programSlug } : {}),
      ...guardFields(),
    };

    startTransition(async () => {
      const result = await submitWaitlistAction(payload);
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        return;
      }
      setSubmitted(true);
    });
  }

  const firstFieldError = (name: string): string | null => fieldErrors[name]?.[0] ?? null;

  if (submitted) {
    return (
      <p className="rounded-lg bg-brand-100 px-6 py-4 text-sm font-medium text-brand-forest">
        {t("waitlist.success")}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="relative space-y-4">
      <HoneypotField inputRef={honeypotRef} />
      {formError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="waitlist-name" className={labelClass}>
            {t("waitlist.name")} <span className="text-brand-600">*</span>
          </label>
          <input id="waitlist-name" name="name" type="text" required className={inputClass} />
          {firstFieldError("name") ? (
            <span className={fieldErrorClass}>{firstFieldError("name")}</span>
          ) : null}
        </div>
        <div>
          <label htmlFor="waitlist-email" className={labelClass}>
            {t("waitlist.email")} <span className="text-brand-600">*</span>
          </label>
          <input id="waitlist-email" name="email" type="email" required className={inputClass} />
          {firstFieldError("email") ? (
            <span className={fieldErrorClass}>{firstFieldError("email")}</span>
          ) : null}
        </div>
      </div>

      <div>
        <label htmlFor="waitlist-phone" className={labelClass}>
          {t("waitlist.phone")} <span className="text-brand-600">*</span>
        </label>
        <input
          id="waitlist-phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          className={inputClass}
        />
        {firstFieldError("phone") ? (
          <span className={fieldErrorClass}>{firstFieldError("phone")}</span>
        ) : null}
      </div>

      <div>
        <label htmlFor="waitlist-program" className={labelClass}>
          {t("waitlist.course")}
        </label>
        <select
          id="waitlist-program"
          name="programSlug"
          className={inputClass}
          defaultValue=""
        >
          <option value="" disabled>
            {t("waitlist.coursePlaceholder")}
          </option>
          {programs.map((program) => (
            <option key={program.slug} value={program.slug}>
              {program.name}
            </option>
          ))}
        </select>
        {firstFieldError("programSlug") ? (
          <span className={fieldErrorClass}>{firstFieldError("programSlug")}</span>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center rounded-md bg-brand-spa px-8 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-brand-spaDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {pending ? t("waitlist.submitting") : t("waitlist.submit")}
      </button>
    </form>
  );
}
