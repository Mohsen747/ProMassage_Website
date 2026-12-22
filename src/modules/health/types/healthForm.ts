// Domain types for the health intake form. The FIELD LIST itself lives in
// `config/healthFormFields.ts`; these types describe its shape and the stored
// submission.

/** A label in both form languages. French pages show the English label. */
export interface BilingualText {
  en: string;
  fa: string;
}

export type HealthFieldType =
  | "text"
  | "textarea"
  | "email"
  | "tel"
  | "date"
  | "select"
  | "radio"
  | "checkboxGroup";

export interface HealthFieldOption {
  value: string;
  label: BilingualText;
}

/**
 * Show this field only when another field has a given value
 * (e.g. "weeks of pregnancy" only when "pregnant" is "yes").
 */
export interface HealthFieldCondition {
  fieldId: string;
  equals: string;
}

export interface HealthFieldDefinition {
  /** Stable key in the stored answers JSON. Renaming it orphans old answers. */
  id: string;
  type: HealthFieldType;
  label: BilingualText;
  help?: BilingualText;
  required: boolean;
  /** For select / radio / checkboxGroup. */
  options?: HealthFieldOption[];
  /** For text / textarea. Defaults to 200 / 2000. */
  maxLength?: number;
  showIf?: HealthFieldCondition;
}

export interface HealthFormSection {
  id: string;
  title: BilingualText;
  fields: HealthFieldDefinition[];
}

/** One consent statement the client must tick. */
export interface HealthConsentStatement {
  id: string;
  text: BilingualText;
}

/** A single answer: text, or the chosen values of a checkbox group. */
export type HealthAnswerValue = string | string[];

export type HealthAnswers = Record<string, HealthAnswerValue>;

export type HealthFormStatus = "new" | "reviewed";

/** A stored submission (admin view). */
export interface HealthFormSubmission {
  id: string;
  formVersion: string;
  locale: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  answers: HealthAnswers;
  consentGiven: boolean;
  signatureName: string;
  signedAt: Date;
  status: HealthFormStatus;
  reviewedAt: Date | null;
  reviewedById: string | null;
  createdAt: Date;
}

/** List row for the admin index — deliberately carries no health answers. */
export type HealthFormListItem = Pick<
  HealthFormSubmission,
  "id" | "firstName" | "lastName" | "email" | "status" | "createdAt"
>;
