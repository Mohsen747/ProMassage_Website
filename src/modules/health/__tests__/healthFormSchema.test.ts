import { describe, it, expect } from "vitest";
import {
  CONSENTS_KEY,
  SIGNATURE_KEY,
  healthFormSchema,
  isPlausibleBirthDate,
} from "@/modules/health/validators/healthFormSchema";
import {
  HEALTH_CONSENT_STATEMENTS,
  HEALTH_FORM_SECTIONS,
  IDENTITY_FIELD_IDS,
  listHealthFields,
} from "@/modules/health/config/healthFormFields";

// The schema is generated from the field config. These tests pin both: the
// config stays internally consistent, and validation enforces it.

const ALL_CONSENTS = HEALTH_CONSENT_STATEMENTS.map((statement) => statement.id);

const VALID = {
  firstName: "Ada",
  lastName: "Lovelace",
  dateOfBirth: "1990-05-17",
  phone: "514-555-0100",
  email: "ada@example.test",
  reasonForVisit: "Lower back tension",
  previousMassage: "yes",
  physicianCare: "no",
  pregnant: "notApplicable",
  pressurePreference: "medium",
  painAreas: ["lowerBack", "neck"],
  [CONSENTS_KEY]: ALL_CONSENTS,
  [SIGNATURE_KEY]: "Ada Lovelace",
};

function errorsOf(input: Record<string, unknown>): Record<string, string[] | undefined> {
  const result = healthFormSchema.safeParse(input);
  if (result.success) return {};
  return result.error.flatten().fieldErrors as Record<string, string[] | undefined>;
}

describe("field config", () => {
  const fields = listHealthFields();

  it("has unique ids that never collide with the consent/signature keys", () => {
    const ids = fields.map((field) => field.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(CONSENTS_KEY);
    expect(ids).not.toContain(SIGNATURE_KEY);
  });

  it("keeps every identity field, required", () => {
    for (const id of IDENTITY_FIELD_IDS) {
      expect(fields.find((field) => field.id === id)?.required).toBe(true);
    }
  });

  it("gives every choice field options and every condition a real trigger", () => {
    const ids = new Set(fields.map((field) => field.id));
    for (const field of fields) {
      if (["select", "radio", "checkboxGroup"].includes(field.type)) {
        expect(field.options?.length).toBeGreaterThan(0);
      }
      if (field.showIf) expect(ids.has(field.showIf.fieldId)).toBe(true);
    }
  });

  it("has a Persian label for every section, field and option", () => {
    for (const section of HEALTH_FORM_SECTIONS) {
      expect(section.title.fa).not.toBe("");
      for (const field of section.fields) {
        expect(field.label.fa).not.toBe("");
        for (const option of field.options ?? []) expect(option.label.fa).not.toBe("");
      }
    }
  });
});

describe("healthFormSchema", () => {
  it("accepts a complete form and keeps only visible, non-empty answers", () => {
    const result = healthFormSchema.safeParse({ ...VALID, pregnancyWeeks: "12", unknownField: "x" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.answers.painAreas).toEqual(["lowerBack", "neck"]);
    expect(result.data.answers).not.toHaveProperty("pregnancyWeeks");
    expect(result.data.answers).not.toHaveProperty("unknownField");
    expect(result.data.signatureName).toBe("Ada Lovelace");
  });

  it("reports missing required fields by id, as codes", () => {
    const errors = errorsOf({ ...VALID, firstName: " ", pressurePreference: undefined });
    expect(errors.firstName).toEqual(["required"]);
    expect(errors.pressurePreference).toEqual(["required"]);
  });

  it("requires a conditional field only when it is shown", () => {
    expect(errorsOf({ ...VALID, pregnant: "yes" }).pregnancyWeeks).toEqual(["required"]);
    expect(errorsOf({ ...VALID, pregnant: "yes", pregnancyWeeks: "20" })).toEqual({});
  });

  it("rejects values outside the configured options", () => {
    expect(errorsOf({ ...VALID, pressurePreference: "extreme" }).pressurePreference).toEqual(["invalid"]);
    expect(errorsOf({ ...VALID, painAreas: ["neck", "tail"] }).painAreas).toEqual(["invalid"]);
  });

  it("validates email, phone and birth date", () => {
    const errors = errorsOf({ ...VALID, email: "nope", phone: "abc", dateOfBirth: "2999-01-01" });
    expect(errors.email).toEqual(["invalid"]);
    expect(errors.phone).toEqual(["invalid"]);
    expect(errors.dateOfBirth).toEqual(["invalid"]);
  });

  it("requires every consent and a typed signature", () => {
    const errors = errorsOf({ ...VALID, [CONSENTS_KEY]: ALL_CONSENTS.slice(1), [SIGNATURE_KEY]: "" });
    expect(errors[CONSENTS_KEY]).toEqual(["consent"]);
    expect(errors[SIGNATURE_KEY]).toEqual(["signature"]);
  });

  it("caps free-text length", () => {
    expect(errorsOf({ ...VALID, medications: "x".repeat(2001) }).medications).toEqual(["tooLong"]);
  });
});

describe("isPlausibleBirthDate", () => {
  const today = new Date("2026-12-04T12:00:00Z");
  it("accepts real past dates and rejects the impossible", () => {
    expect(isPlausibleBirthDate("2000-02-29", today)).toBe(true);
    expect(isPlausibleBirthDate("2001-02-29", today)).toBe(false);
    expect(isPlausibleBirthDate("1899-12-31", today)).toBe(false);
    expect(isPlausibleBirthDate("2027-01-01", today)).toBe(false);
  });
});
