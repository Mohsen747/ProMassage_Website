"use client";

import type { HealthFieldDefinition } from "@/modules/health/types/healthForm";
import { pickText } from "@/modules/health/services/healthFormDisplay";

// Renders ONE field from the config. Large touch targets and native inputs
// (date picker, tel keypad, email keyboard) for phones opened from the QR code.

interface Props {
  field: HealthFieldDefinition;
  locale: string;
  value: string | string[] | undefined;
  errorText: string | null;
  onChange: (value: string) => void;
  onToggle: (option: string) => void;
}

const inputClass =
  "w-full rounded-sm border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500";
const choiceClass =
  "flex min-h-[44px] items-center gap-3 rounded-md border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50";

const INPUT_TYPE: Partial<Record<HealthFieldDefinition["type"], string>> = {
  text: "text",
  email: "email",
  tel: "tel",
  date: "date",
};

const AUTOCOMPLETE: Record<string, string> = {
  firstName: "given-name",
  lastName: "family-name",
  email: "email",
  phone: "tel",
  dateOfBirth: "bday",
  address: "street-address",
};

export default function HealthFieldInput({ field, locale, value, errorText, onChange, onToggle }: Props) {
  const label = pickText(field.label, locale);
  const textValue = typeof value === "string" ? value : "";
  const chosen = Array.isArray(value) ? value : [];
  const errorId = `${field.id}-error`;
  const describedBy = errorText ? errorId : undefined;
  const isChoiceGroup = field.type === "radio" || field.type === "checkboxGroup";

  const labelNode = (
    <>
      {label}
      {field.required ? <span className="text-brand-600"> *</span> : null}
    </>
  );

  return (
    <div>
      {isChoiceGroup ? (
        <fieldset aria-describedby={describedBy}>
          <legend className="mb-2 block text-sm font-medium text-stone-700">{labelNode}</legend>
          {field.help ? <p className="mb-2 text-xs text-stone-500">{pickText(field.help, locale)}</p> : null}
          <div className="grid gap-2 sm:grid-cols-2">
            {(field.options ?? []).map((option) => (
              <label key={option.value} className={choiceClass}>
                <input
                  type={field.type === "radio" ? "radio" : "checkbox"}
                  name={field.id}
                  value={option.value}
                  checked={field.type === "radio" ? textValue === option.value : chosen.includes(option.value)}
                  onChange={() => (field.type === "radio" ? onChange(option.value) : onToggle(option.value))}
                  className="h-5 w-5 shrink-0 accent-brand-600"
                />
                {pickText(option.label, locale)}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <>
          <label htmlFor={field.id} className="mb-1.5 block text-sm font-medium text-stone-700">
            {labelNode}
          </label>
          {field.help ? <p className="mb-2 text-xs text-stone-500">{pickText(field.help, locale)}</p> : null}
          {field.type === "textarea" ? (
            <textarea
              id={field.id}
              rows={3}
              value={textValue}
              maxLength={field.maxLength ?? 2000}
              aria-invalid={Boolean(errorText)}
              aria-describedby={describedBy}
              onChange={(event) => onChange(event.target.value)}
              className={inputClass}
            />
          ) : field.type === "select" ? (
            <select
              id={field.id}
              value={textValue}
              aria-invalid={Boolean(errorText)}
              aria-describedby={describedBy}
              onChange={(event) => onChange(event.target.value)}
              className={inputClass}
            >
              <option value="">—</option>
              {(field.options ?? []).map((option) => (
                <option key={option.value} value={option.value}>
                  {pickText(option.label, locale)}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={field.id}
              type={INPUT_TYPE[field.type] ?? "text"}
              value={textValue}
              maxLength={field.maxLength ?? 200}
              autoComplete={AUTOCOMPLETE[field.id]}
              dir={field.type === "email" || field.type === "tel" ? "ltr" : undefined}
              aria-invalid={Boolean(errorText)}
              aria-describedby={describedBy}
              onChange={(event) => onChange(event.target.value)}
              className={inputClass}
            />
          )}
        </>
      )}
      {errorText ? (
        <span id={errorId} className="mt-1.5 block text-xs text-red-600">
          {errorText}
        </span>
      ) : null}
    </div>
  );
}
