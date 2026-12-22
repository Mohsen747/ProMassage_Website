"use client";

import { useState, useTransition } from "react";
import { submitHealthFormAction } from "@/modules/health/server/actions/healthFormActions";
import {
  CONSENTS_KEY,
  SIGNATURE_KEY,
  isFieldVisible,
} from "@/modules/health/validators/healthFormSchema";
import type { HealthFieldDefinition } from "@/modules/health/types/healthForm";
import { useFormGuard } from "@/shared/abuse/useFormGuard";
import { SUBMISSION_REJECTED } from "@/shared/abuse/formGuardFields";

// Client state for the health intake form. Values are kept in state (not read
// from the DOM on submit) because conditional fields must appear as soon as
// their trigger changes. Nothing here is persisted in the browser.

type Values = Record<string, string | string[]>;

export function useHealthIntakeForm() {
  const [values, setValues] = useState<Values>({});
  const [consents, setConsents] = useState<string[]>([]);
  const [signature, setSignature] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<"summary" | "generic" | null>(null);
  // Server-provided, already localized text (the abuse guard's neutral refusal).
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, startTransition] = useTransition();
  const { honeypotRef, guardFields } = useFormGuard();

  function setValue(fieldId: string, value: string): void {
    setValues((current) => ({ ...current, [fieldId]: value }));
  }

  function toggleOption(fieldId: string, option: string): void {
    setValues((current) => {
      const chosen = Array.isArray(current[fieldId]) ? (current[fieldId] as string[]) : [];
      const next = chosen.includes(option) ? chosen.filter((entry) => entry !== option) : [...chosen, option];
      return { ...current, [fieldId]: next };
    });
  }

  function toggleConsent(consentId: string): void {
    setConsents((current) =>
      current.includes(consentId) ? current.filter((entry) => entry !== consentId) : [...current, consentId]
    );
  }

  const isVisible = (field: HealthFieldDefinition): boolean => isFieldVisible(field, values);

  function submit(): void {
    setFieldErrors({});
    setFormError(null);
    setServerMessage(null);
    startTransition(async () => {
      const result = await submitHealthFormAction({
        ...values,
        [CONSENTS_KEY]: consents,
        [SIGNATURE_KEY]: signature,
        ...guardFields(),
      });
      if (result.ok) {
        setSubmitted(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!result.fieldErrors) {
        if (result.code === SUBMISSION_REJECTED) setServerMessage(result.error);
        setFormError("generic");
        return;
      }
      const firstCodes: Record<string, string> = {};
      for (const [key, codes] of Object.entries(result.fieldErrors)) {
        if (codes[0]) firstCodes[key] = codes[0];
      }
      setFieldErrors(firstCodes);
      setFormError("summary");
    });
  }

  return {
    values,
    consents,
    signature,
    setSignature,
    fieldErrors,
    formError,
    serverMessage,
    honeypotRef,
    submitted,
    pending,
    setValue,
    toggleOption,
    toggleConsent,
    isVisible,
    submit,
  };
}
