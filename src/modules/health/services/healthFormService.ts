import type {
  HealthAnswers,
  HealthFormListItem,
  HealthFormSubmission,
} from "@/modules/health/types/healthForm";
import type { ParsedHealthForm } from "@/modules/health/validators/healthFormSchema";
import * as healthFormRepository from "@/modules/health/repositories/healthFormRepository";
import { HEALTH_FORM_VERSION, IDENTITY_FIELD_IDS } from "@/modules/health/config/healthFormFields";
import { NotFoundError } from "@/modules/health/constants/errors";
import { notifyHealthFormSubmitted } from "@/modules/health/services/healthFormNotificationService";

// Health intake business logic. Identity fields are lifted out of the answers
// into their own columns; everything else stays in the JSON answers. Nothing in
// this module logs answer content.

export interface SplitAnswers {
  identity: Record<(typeof IDENTITY_FIELD_IDS)[number], string>;
  health: HealthAnswers;
}

/** Pure: separate the identity columns from the health answers. */
export function splitIdentity(answers: HealthAnswers): SplitAnswers {
  const health: HealthAnswers = { ...answers };
  const identity = {} as SplitAnswers["identity"];
  for (const id of IDENTITY_FIELD_IDS) {
    const value = answers[id];
    identity[id] = typeof value === "string" ? value : "";
    delete health[id];
  }
  return { identity, health };
}

export async function submitHealthForm(
  form: ParsedHealthForm,
  locale: string,
  now: Date = new Date()
): Promise<{ id: string }> {
  const { identity, health } = splitIdentity(form.answers);

  const created = await healthFormRepository.createHealthFormSubmission({
    formVersion: HEALTH_FORM_VERSION,
    locale,
    firstName: identity.firstName,
    lastName: identity.lastName,
    email: identity.email.toLowerCase(),
    phone: identity.phone,
    dateOfBirth: new Date(`${identity.dateOfBirth}T00:00:00.000Z`),
    answers: health,
    consentGiven: true,
    signatureName: form.signatureName,
    signedAt: now,
  });

  await notifyHealthFormSubmitted({
    email: identity.email.toLowerCase(),
    firstName: identity.firstName,
    lastName: identity.lastName,
    locale,
    submissionId: created.id,
  });

  return created;
}

export async function listHealthForms(): Promise<HealthFormListItem[]> {
  return healthFormRepository.findHealthFormList();
}

export async function getHealthForm(id: string): Promise<HealthFormSubmission> {
  const submission = await healthFormRepository.findHealthFormById(id);
  if (!submission) throw new NotFoundError("Health form");
  return submission;
}

export async function markReviewed(id: string, reviewerId: string, now: Date = new Date()): Promise<void> {
  await getHealthForm(id);
  await healthFormRepository.markHealthFormReviewed(id, reviewerId, now);
}

export async function countNewHealthForms(): Promise<number> {
  return healthFormRepository.countNewHealthForms();
}
