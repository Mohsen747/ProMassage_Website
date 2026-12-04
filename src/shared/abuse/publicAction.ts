import { z } from "zod";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { SlidingWindowRateLimiter } from "@/shared/abuse/rateLimiter";
import { getClientIp } from "@/shared/abuse/clientIp";
import { getRejectionMessage } from "@/shared/abuse/rejectionMessage";
import type { SubmissionPolicy } from "@/shared/abuse/submissionPolicies";
import {
  SUBMISSION_REJECTED,
  SubmissionRejectedError,
  checkFormFields,
  checkRateLimits,
  splitGuardFields,
  type RejectionReason,
} from "@/shared/abuse/submissionGuard";

// `runAction` for public, unauthenticated forms. Order:
//   1. honeypot + time-to-submit (before validation: a bot gets no field errors)
//   2. the form's own Zod schema
//   3. per-IP and per-email rate limits (after validation, so a person fixing a
//      typo is not charged an attempt)
//   4. the handler — the only step that writes to the database or sends email.
// Every refusal returns the same localized message and code.

/** One limiter per server instance — see the limitation note in rateLimiter.ts. */
export const publicFormLimiter = new SlidingWindowRateLimiter();

interface RunPublicArgs<TInput, TOutput> {
  policy: SubmissionPolicy;
  schema: z.ZodType<TInput>;
  input: unknown;
  /** The sender's email from the validated input, for the per-email limit. */
  emailOf?: (parsed: TInput) => string | null | undefined;
  handler: (parsed: TInput) => Promise<TOutput>;
}

function logRejection(policy: SubmissionPolicy, reason: RejectionReason): void {
  // No IP, email or form content in logs — only which form and which rule.
  // eslint-disable-next-line no-console
  console.warn(`[abuse] ${policy.name} submission refused: ${reason}`);
}

export async function runPublicAction<TInput, TOutput>({
  policy,
  schema,
  input,
  emailOf,
  handler,
}: RunPublicArgs<TInput, TOutput>): Promise<ActionResult<TOutput>> {
  const split = splitGuardFields(input);
  const fieldReason = checkFormFields(split, policy);
  if (fieldReason) {
    logRejection(policy, fieldReason);
    return { ok: false, error: await getRejectionMessage(), code: SUBMISSION_REJECTED };
  }

  return runAction({
    schema,
    input: split.data,
    handler: async (parsed) => {
      const reason = checkRateLimits(publicFormLimiter, policy, getClientIp(), emailOf?.(parsed) ?? null);
      if (reason) {
        logRejection(policy, reason);
        throw new SubmissionRejectedError(await getRejectionMessage());
      }
      return handler(parsed);
    },
  });
}
