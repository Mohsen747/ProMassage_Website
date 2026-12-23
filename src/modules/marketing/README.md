# Marketing module

Owns **outbound communication** — transactional email today, campaign/notification
work later. Relocated from `src/shared/email/` as part of the move toward the
7-module target architecture (Clinic · Academy · Store · CRM · Marketing ·
Reports · Admin).

## Layering

```
caller (service/action)
   └── services/emailService.ts        # the module's public API
         ├── templates/*.ts            # pure rendering → EmailContent
         └── server/email/resendClient  # transport; ONLY file importing the SDK
               └── types/email.ts      # provider-independent domain types
```

There is no `repositories/` layer: nothing here is persisted. If email logs or
campaign records are added later, they slot in under `services/` exactly as the
academy module's repositories do.

Same containment rule the academy module applies to Square: **nothing outside
`server/email/` imports the `resend` package**, so swapping providers is a
single-file change.

## Boundary

This module is a **leaf dependency** — other modules call into it, it calls into
none of them (CONTRIBUTING.md §15). `modules/academy` (password reset,
enrollment confirmation), `modules/clinic` (booking emails) and `modules/crm`
(contact form) use it; that direction is one-way and must stay that way.

## Emails sent

| Trigger | To | Language | Function |
|---------|----|----------|----------|
| Contact form saved | sender | page language (en/fr/fa) | `sendContactAcknowledgement` |
| Contact form saved | `ADMIN_NOTIFICATION_EMAIL` | English | `sendContactAdminNotice` |
| Admin replies in `/admin/messages` | sender (BCC clinic inbox) | chosen by admin (en/fr/fa) | `sendContactReply` (throws on failure; Reply-To = the conversation's inbound address) |
| Customer email reply received | clinic inbox | unchanged | `forwardReceivedEmailCopy` (passthrough forward) |
| Booking confirmed | client | booking language (`Appointment.clientLocale`) | `sendBookingConfirmation` (includes cancel link) |
| Booking confirmed | therapist (`Practitioner.email`) | English | `sendTherapistBookingAlert` |
| Booking cancelled (self-serve or admin) | client | booking language | `sendBookingCancellation` |
| Booking cancelled | therapist | English | `sendTherapistCancellation` |
| Academy enrollment created | student | page language | `sendEnrollmentConfirmation` (no price shown) |
| Password reset requested | user | English | `sendPasswordResetEmail` |
| Health form submitted | client | page language | `sendHealthFormReceipt` (no health data) |
| Health form submitted | `ADMIN_NOTIFICATION_EMAIL` | English | `sendHealthFormAdminNotice` ("First L." + admin link only) |

Client-facing copy lives in `templates/copy/{en,fr,fa}.ts`, typed by
`EmailCopy`, so a string cannot be missing in one language. FR and FA are
machine-assisted and need a native-speaker review.

## Failure policy

Every notification goes through `services/safeDelivery.ts`, which **never
throws**: it returns `sent`, `skipped_not_configured` (no `RESEND_API_KEY` /
`EMAIL_FROM`), `skipped_no_recipient` (e.g. `ADMIN_NOTIFICATION_EMAIL` unset) or
`failed`. Emails are sent only after the user's action has been committed, so
a missing key or a provider outage never fails a booking, enrollment or form.
Logs contain only the notification label and outcome — never an address, a
name, or body text. Password reset keeps its original throwing contract.

## Privacy rule: no free text or health data in email

Email is not a safe place for anything a person typed freely or for health
information. So no template renders booking notes, the contact-form message or
any health-form answer; the argument types do not even have those fields.
Staff emails say who and what, then link to the admin panel, where the details
are shown after sign-in. `__tests__/emailPrivacy.test.ts` renders every
`render*` export with sentinel values under those field names and fails if one
appears, or if a new template has no fixture there.

## Contents

| Path | Purpose |
|------|---------|
| `types/email.ts` | `EmailContent`, `SendEmailResult`, per-email argument types |
| `templates/passwordResetEmail.ts` | Renders the password reset email (pure) |
| `templates/emailLayout.ts` · `templates/emailFormat.ts` | Shared HTML shell (RTL for fa), escaping, locale date/price formatting |
| `templates/contactEmails.ts` · `bookingEmails.ts` · `enrollmentEmails.ts` | Notification templates (pure) |
| `templates/copy/*` | Client-facing copy per locale |
| `server/email/emailConfig.ts` | Reads env; reports whether email can be sent |
| `services/safeDelivery.ts` | Best-effort delivery wrapper |
| `server/email/resendClient.ts` | Resend transport — lazy client, `EMAIL_FROM` sender |
| `services/emailService.ts` | Every send function other modules call |
| `services/healthFormEmailService.ts` · `templates/healthFormEmails.ts` · `types/healthFormEmail.ts` | Health form receipt + staff notice; never carry health answers |

Env (add to `.env.example`):

```
RESEND_API_KEY=            # Resend API key; empty = emails are skipped, flows still work
EMAIL_FROM=                # verified sender, e.g. "ProMassage <no-reply@your-verified-domain>"
ADMIN_NOTIFICATION_EMAIL=  # clinic inbox for staff notices; empty = admin notices skipped
```

Links in emails use `NEXT_PUBLIC_SITE_URL` (falls back to the production domain).
