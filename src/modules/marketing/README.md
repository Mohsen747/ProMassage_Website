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
education module's repositories do.

Same containment rule the education module applies to Square: **nothing outside
`server/email/` imports the `resend` package**, so swapping providers is a
single-file change.

## Boundary

This module is a **leaf dependency** — other modules call into it, it calls into
none of them (CONTRIBUTING.md §15). `modules/education` uses it for password
reset email; that direction is one-way and must stay that way.

## Contents

| Path | Purpose |
|------|---------|
| `types/email.ts` | `EmailContent`, `SendEmailResult`, per-email argument types |
| `templates/passwordResetEmail.ts` | Renders the password reset email (pure) |
| `server/email/resendClient.ts` | Resend transport — lazy client, `EMAIL_FROM` sender |
| `services/emailService.ts` | `sendPasswordResetEmail` — what other modules call |

Env: `RESEND_API_KEY`, `EMAIL_FROM` (see `.env.example`).
