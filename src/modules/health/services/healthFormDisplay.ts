import type {
  BilingualText,
  HealthAnswers,
  HealthFieldDefinition,
  HealthFormSection,
} from "@/modules/health/types/healthForm";
import {
  HEALTH_CONSENT_STATEMENTS,
  HEALTH_FORM_SECTIONS,
  IDENTITY_FIELD_IDS,
} from "@/modules/health/config/healthFormFields";

// Pure helpers that turn the field config + stored answers into display text.
// Used by the public form (labels in the page language) and the admin view
// (English labels, option values resolved to their labels).

/** Persian pages get Persian; English and French pages get English. */
export function pickText(text: BilingualText, locale: string): string {
  return locale === "fa" ? text.fa : text.en;
}

export interface AnswerRow {
  fieldId: string;
  label: string;
  value: string;
}

export interface AnswerSection {
  title: string;
  rows: AnswerRow[];
}

const NOT_ANSWERED = "—";

function describeAnswer(field: HealthFieldDefinition, value: HealthAnswers[string] | undefined): string {
  if (value === undefined) return NOT_ANSWERED;
  const labelFor = (raw: string): string =>
    field.options?.find((entry) => entry.value === raw)?.label.en ?? raw;
  if (Array.isArray(value)) return value.length ? value.map(labelFor).join(", ") : NOT_ANSWERED;
  return field.options ? labelFor(value) : value;
}

/**
 * Admin view rows in English, by section, skipping identity fields (shown
 * separately). Answers whose field no longer exists in the config (an older
 * form version) are listed under "Other answers" so nothing is hidden.
 */
export function buildAnswerSections(
  answers: HealthAnswers,
  sections: HealthFormSection[] = HEALTH_FORM_SECTIONS
): AnswerSection[] {
  const identity = new Set<string>(IDENTITY_FIELD_IDS);
  const known = new Set<string>();

  const result = sections
    .map((section) => ({
      title: section.title.en,
      rows: section.fields
        .filter((field) => !identity.has(field.id))
        .filter((field) => !field.showIf || answers[field.id] !== undefined)
        .map((field) => {
          known.add(field.id);
          return { fieldId: field.id, label: field.label.en, value: describeAnswer(field, answers[field.id]) };
        }),
    }))
    .filter((section) => section.rows.length > 0);

  const orphans = Object.entries(answers).filter(([id]) => !known.has(id) && !identity.has(id));
  if (orphans.length > 0) {
    result.push({
      title: "Other answers (older form version)",
      rows: orphans.map(([id, value]) => ({
        fieldId: id,
        label: id,
        value: Array.isArray(value) ? value.join(", ") : value,
      })),
    });
  }
  return result;
}

/** Consent statements as accepted, in English, for the admin record. */
export function listConsentTexts(): string[] {
  return HEALTH_CONSENT_STATEMENTS.map((statement) => statement.text.en);
}
