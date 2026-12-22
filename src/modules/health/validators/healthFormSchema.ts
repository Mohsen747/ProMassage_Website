import { z } from "zod";
import type {
  HealthAnswers,
  HealthConsentStatement,
  HealthFieldDefinition,
  HealthFormSection,
} from "@/modules/health/types/healthForm";
import {
  HEALTH_CONSENT_STATEMENTS,
  HEALTH_FORM_SECTIONS,
} from "@/modules/health/config/healthFormFields";

// Validation is GENERATED from the field config, so editing the config is the
// only change needed when the form changes. Input is a flat object: one key
// per field id, plus `consents` (ticked statement ids) and `signatureName`.
// Errors are reported under the field id as a short CODE (see
// HEALTH_FORM_ERROR_CODES) that the form translates, so a Persian page never
// shows an English validation sentence.

export const HEALTH_FORM_ERROR_CODES = ["required", "invalid", "tooLong", "consent", "signature"] as const;
export type HealthFormErrorCode = (typeof HEALTH_FORM_ERROR_CODES)[number];

export const CONSENTS_KEY = "consents";
export const SIGNATURE_KEY = "signatureName";

const DEFAULT_TEXT_MAX = 200;
const DEFAULT_TEXTAREA_MAX = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s.]{7,20}$/;

export interface ParsedHealthForm {
  answers: HealthAnswers;
  consentIds: string[];
  signatureName: string;
}

type RawInput = Record<string, unknown>;

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string");
}

/** A conditional field is visible only when its trigger has the given value. */
export function isFieldVisible(field: HealthFieldDefinition, raw: RawInput): boolean {
  if (!field.showIf) return true;
  return asText(raw[field.showIf.fieldId]) === field.showIf.equals;
}

/** True when `YYYY-MM-DD` is a real date between 1900-01-01 and today. */
export function isPlausibleBirthDate(value: string, today: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal && year >= 1900 && date.getTime() <= today.getTime();
}

/** One field's problem, or null when the value is acceptable. */
function checkField(field: HealthFieldDefinition, value: unknown): HealthFormErrorCode | null {
  if (field.type === "checkboxGroup") {
    const chosen = asList(value);
    if (field.required && chosen.length === 0) return "required";
    const allowed = new Set((field.options ?? []).map((entry) => entry.value));
    return chosen.every((entry) => allowed.has(entry)) ? null : "invalid";
  }

  const text = asText(value);
  if (!text) return field.required ? "required" : null;

  switch (field.type) {
    case "email":
      return EMAIL_PATTERN.test(text) && text.length <= 254 ? null : "invalid";
    case "tel":
      return PHONE_PATTERN.test(text) ? null : "invalid";
    case "date":
      return isPlausibleBirthDate(text) ? null : "invalid";
    case "select":
    case "radio":
      return (field.options ?? []).some((entry) => entry.value === text) ? null : "invalid";
    case "textarea":
      return text.length <= (field.maxLength ?? DEFAULT_TEXTAREA_MAX) ? null : "tooLong";
    default:
      return text.length <= (field.maxLength ?? DEFAULT_TEXT_MAX) ? null : "tooLong";
  }
}

/** Keep only visible, known, non-empty answers, trimmed. */
function normalizeAnswers(sections: HealthFormSection[], raw: RawInput): HealthAnswers {
  const answers: HealthAnswers = {};
  for (const field of sections.flatMap((section) => section.fields)) {
    if (!isFieldVisible(field, raw)) continue;
    if (field.type === "checkboxGroup") {
      const chosen = asList(raw[field.id]);
      if (chosen.length > 0) answers[field.id] = chosen;
    } else {
      const text = asText(raw[field.id]);
      if (text) answers[field.id] = text;
    }
  }
  return answers;
}

export function buildHealthFormSchema(
  sections: HealthFormSection[] = HEALTH_FORM_SECTIONS,
  consents: HealthConsentStatement[] = HEALTH_CONSENT_STATEMENTS
) {
  return z
    .record(z.string(), z.unknown())
    .superRefine((raw, ctx) => {
      for (const field of sections.flatMap((section) => section.fields)) {
        if (!isFieldVisible(field, raw)) continue;
        const problem = checkField(field, raw[field.id]);
        if (problem) ctx.addIssue({ code: "custom", message: problem, path: [field.id] });
      }

      const ticked = new Set(asList(raw[CONSENTS_KEY]));
      if (!consents.every((statement) => ticked.has(statement.id))) {
        ctx.addIssue({ code: "custom", message: "consent", path: [CONSENTS_KEY] });
      }

      const signature = asText(raw[SIGNATURE_KEY]);
      if (signature.length < 2 || signature.length > 120) {
        ctx.addIssue({ code: "custom", message: "signature", path: [SIGNATURE_KEY] });
      }
    })
    .transform(
      (raw): ParsedHealthForm => ({
        answers: normalizeAnswers(sections, raw),
        consentIds: consents.map((statement) => statement.id),
        signatureName: asText(raw[SIGNATURE_KEY]),
      })
    );
}

export const healthFormSchema = buildHealthFormSchema();

export const healthFormStatusSchema = z.enum(["new", "reviewed"]);
