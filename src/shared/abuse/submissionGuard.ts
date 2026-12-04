import { createHash } from "node:crypto";
import { AppError } from "@/shared/errors/appError";
import { ELAPSED_FIELD, HONEYPOT_FIELD, SUBMISSION_REJECTED } from "@/shared/abuse/formGuardFields";
import type { SubmissionPolicy } from "@/shared/abuse/submissionPolicies";
import type { SlidingWindowRateLimiter } from "@/shared/abuse/rateLimiter";

// Pure decision logic for the public-form guard: no headers, no i18n, no
// clock of its own. `publicAction.ts` wires it to the request.

export { SUBMISSION_REJECTED };

/** Which rule refused a submission. Logged server-side only, never sent to the client. */
export type RejectionReason = "honeypot" | "tooFast" | "missingGuard" | "ipLimit" | "emailLimit";

/** Thrown (or returned) for any refused submission; its message is the localized neutral text. */
export class SubmissionRejectedError extends AppError {
  constructor(message: string) {
    super(message, SUBMISSION_REJECTED);
    this.name = "SubmissionRejectedError";
  }
}

export interface SplitInput {
  /** The submission without the guard fields, ready for the form's own schema. */
  data: unknown;
  honeypot: unknown;
  elapsedMs: unknown;
}

/** Take the guard fields out so a strict or record-shaped schema never sees them. */
export function splitGuardFields(input: unknown): SplitInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { data: input, honeypot: undefined, elapsedMs: undefined };
  }
  const {
    [HONEYPOT_FIELD]: honeypot,
    [ELAPSED_FIELD]: elapsedMs,
    ...data
  } = input as Record<string, unknown>;
  return { data, honeypot, elapsedMs };
}

/** Honeypot filled, guard fields missing, or submitted faster than a person can type. */
export function checkFormFields(split: SplitInput, policy: SubmissionPolicy): RejectionReason | null {
  if (!policy.formChecks) return null;
  if (typeof split.honeypot !== "string" || typeof split.elapsedMs !== "number") {
    return "missingGuard";
  }
  if (split.honeypot.trim() !== "") return "honeypot";
  if (!Number.isFinite(split.elapsedMs) || split.elapsedMs < policy.minFillMs) return "tooFast";
  return null;
}

/** Emails are hashed before they become map keys, so the limiter never holds an address. */
export function emailKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

/**
 * Count this attempt against the IP and email limits. An unknown IP is not
 * limited by IP (one shared "unknown" bucket would lock out everyone at once);
 * the email limit still applies.
 */
export function checkRateLimits(
  limiter: SlidingWindowRateLimiter,
  policy: SubmissionPolicy,
  ip: string | null,
  email: string | null
): RejectionReason | null {
  if (ip && !limiter.consume(`${policy.name}:ip:${ip}`, policy.perIp.limit, policy.perIp.windowMs)) {
    return "ipLimit";
  }
  if (
    email &&
    policy.perEmail &&
    !limiter.consume(`${policy.name}:email:${emailKey(email)}`, policy.perEmail.limit, policy.perEmail.windowMs)
  ) {
    return "emailLimit";
  }
  return null;
}
