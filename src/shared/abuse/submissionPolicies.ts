// Per-form abuse limits. Numbers are deliberately generous for a real person
// (who sends one contact message, one booking) and tight for a script.

export interface RateRule {
  limit: number;
  windowMs: number;
}

export interface SubmissionPolicy {
  /** Short id used in rate-limit keys and server logs; never shown to users. */
  name: string;
  perIp: RateRule;
  /** Omit for forms with no email (or where the email is not the sender's). */
  perEmail?: RateRule;
  /** Honeypot + time-to-submit check. Off only for one-click forms with no inputs. */
  formChecks: boolean;
  /** Fastest plausible human fill time. */
  minFillMs: number;
}

const HOUR = 60 * 60 * 1000;

export const SUBMISSION_POLICIES = {
  contact: {
    name: "contact",
    perIp: { limit: 5, windowMs: HOUR },
    perEmail: { limit: 3, windowMs: HOUR },
    formChecks: true,
    minFillMs: 3000,
  },
  booking: {
    name: "booking",
    perIp: { limit: 10, windowMs: HOUR },
    perEmail: { limit: 5, windowMs: HOUR },
    formChecks: true,
    minFillMs: 3000,
  },
  cancellation: {
    name: "cancellation",
    perIp: { limit: 10, windowMs: HOUR },
    formChecks: false,
    minFillMs: 0,
  },
  healthForm: {
    name: "healthForm",
    perIp: { limit: 5, windowMs: HOUR },
    perEmail: { limit: 3, windowMs: HOUR },
    formChecks: true,
    minFillMs: 3000,
  },
  waitlist: {
    name: "waitlist",
    perIp: { limit: 5, windowMs: HOUR },
    perEmail: { limit: 3, windowMs: HOUR },
    formChecks: true,
    minFillMs: 3000,
  },
  signup: {
    name: "signup",
    perIp: { limit: 5, windowMs: HOUR },
    perEmail: { limit: 3, windowMs: HOUR },
    formChecks: true,
    minFillMs: 3000,
  },
  passwordReset: {
    name: "passwordReset",
    perIp: { limit: 5, windowMs: HOUR },
    perEmail: { limit: 3, windowMs: HOUR },
    formChecks: true,
    minFillMs: 1500,
  },
} as const satisfies Record<string, SubmissionPolicy>;
