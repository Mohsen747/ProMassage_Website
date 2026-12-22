# Abuse protection for public forms

Every public, unauthenticated form that writes to the database or sends email
goes through `runPublicAction` (`src/shared/abuse/publicAction.ts`) instead of
the plain `runAction`.

## What is checked, in order

1. **Honeypot.** Each form renders a hidden input (`hp_website`, see
   `HoneypotField.tsx`). People never see it; simple bots fill every input.
2. **Time to submit.** The browser sends how long the form was on screen
   (`formElapsedMs`, from `useFormGuard`). Anything faster than the policy's
   `minFillMs` (3 s; 1.5 s for "forgot password") is refused. A request with
   neither field — a script posting straight to the action — is refused too.
3. **The form's own validation** (Zod). A person fixing a typo is not charged
   a rate-limit attempt.
4. **Rate limits** per IP and per email (email addresses are SHA-256 hashed
   before they are used as keys).
5. Only then the handler runs — the only step that writes a row or sends email.

A refused submission gets one neutral, localized message
(`formGuard.rejected` in `src/messages/{en,fr,fa}/core.ts`) and the code
`SUBMISSION_REJECTED`, whichever rule refused it. The server log records the
form and the rule (`[abuse] contact submission refused: ipLimit`), never the IP,
email or form content.

## Limits

| Form | Action | Per IP / hour | Per email / hour | Honeypot + timing |
|------|--------|---------------|------------------|-------------------|
| Contact | `submitContactMessageAction` | 5 | 3 | yes |
| Guest booking | `submitBookingAction` | 10 | 5 | yes |
| Online cancellation | `cancelBookingAction` | 10 | — | no (one button) |
| Health form | `submitHealthFormAction` | 5 | 3 | yes |
| Academy waitlist | `submitWaitlistAction` | 5 | 3 | yes |
| Student signup | `signupAction` | 5 | 3 | yes |
| Forgot password | `requestPasswordResetAction` | 5 | 3 | yes |

Change them in `src/shared/abuse/submissionPolicies.ts`.

Not covered (yet): login (Auth.js credentials provider, outside server
actions), reset-password with a token, the public booking lookup by
confirmation code, and slot queries. Enrollment requires a signed-in student.

## Limitation: in-memory counters on serverless

The counters live in the memory of one server process
(`src/shared/abuse/rateLimiter.ts`). On Vercel each function instance has its
own memory, several instances run at once, and they are recycled often. So in
production the limits are **per instance and best-effort**: they stop a single
noisy client hitting a warm instance, but a sender spread across instances (or
arriving after a cold start) gets more attempts than the table says. The
honeypot and timing checks do not depend on shared state and work everywhere.

For a limit that holds across instances on this hosting, one of:

- **Vercel WAF rate limiting** (Vercel Firewall, configured in the dashboard,
  no code or package). Can limit by IP per path. Plan-dependent.
- **A shared store**, e.g. Upstash Redis with `@upstash/ratelimit` (a new
  external service and a new package — needs the owner's approval). The
  `SlidingWindowRateLimiter.consume(key, limit, windowMs)` call is the single
  place to swap.

Neither is set up. The IP comes from `x-forwarded-for` / `x-real-ip`, which
Vercel sets; behind a different proxy, check it overwrites those headers.
