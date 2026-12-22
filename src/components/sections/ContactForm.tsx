"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import { submitContactMessageAction } from "@/modules/crm/server/actions/contactActions";
import HoneypotField from "@/shared/abuse/HoneypotField";
import { useFormGuard } from "@/shared/abuse/useFormGuard";

const inputClass =
  "w-full px-4 py-3 bg-white border border-stone-300 rounded-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition";
const labelClass = "block text-sm font-medium text-stone-700 mb-1.5";
const fieldErrorClass = "mt-1.5 block text-xs text-red-600";

export default function ContactForm() {
  const t = useTranslations("contactForm");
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
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
      ...guardFields(),
    };

    startTransition(async () => {
      const result = await submitContactMessageAction(payload);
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
      <div className="bg-brand-50 border border-brand-200 rounded-sm p-8 text-center">
        <p className="text-brand-800 font-medium text-lg mb-2">{t("submittedTitle")}</p>
        <p className="text-stone-600 text-sm">{t("submittedBody")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="relative space-y-5" noValidate>
      <HoneypotField inputRef={honeypotRef} />
      {formError ? (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}

      <div>
        <label htmlFor="name" className={labelClass}>
          {t("nameLabel")} <span className="text-brand-600">*</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          autoComplete="name"
          className={inputClass}
          placeholder={t("namePlaceholder")}
        />
        {firstFieldError("name") ? (
          <span className={fieldErrorClass}>{firstFieldError("name")}</span>
        ) : null}
      </div>

      <div>
        <label htmlFor="email" className={labelClass}>
          {t("emailLabel")} <span className="text-brand-600">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className={inputClass}
          placeholder={t("emailPlaceholder")}
        />
        {firstFieldError("email") ? (
          <span className={fieldErrorClass}>{firstFieldError("email")}</span>
        ) : null}
      </div>

      <div>
        <label htmlFor="phone" className={labelClass}>
          {t("phoneLabel")} <span className="text-brand-600">*</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          className={inputClass}
          placeholder={t("phonePlaceholder")}
        />
        {firstFieldError("phone") ? (
          <span className={fieldErrorClass}>{firstFieldError("phone")}</span>
        ) : null}
      </div>

      <div>
        <label htmlFor="message" className={labelClass}>
          {t("messageLabel")} <span className="text-brand-600">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          className={`${inputClass} resize-none`}
          placeholder={t("messagePlaceholder")}
        />
        {firstFieldError("message") ? (
          <span className={fieldErrorClass}>{firstFieldError("message")}</span>
        ) : null}
      </div>

      <Button type="submit" variant="primary" size="block" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
