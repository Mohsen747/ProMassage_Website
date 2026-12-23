# CRM module

Owns **lead capture and manual follow-up** — the two places a stranger's contact
details enter the system:

- **`Waitlist`** — program interest submitted from `/academy/schedule`, worked in `/admin/waitlist`
- **`ContactMessage`** — one conversation, started by the public `/contact` form
  (or by an email that matches no conversation), worked in the `/admin/messages`
  mailbox (Inbox, Sent, Drafts, Important, Trash). See
  `docs/contact-mailbox-setup.md` for the inbound-email setup.
  - Read state is the existing `status` column ("new" = unread), so code from
    before the mailbox keeps working on the same database: opening marks read,
    replying marks responded, a customer's emailed reply marks it new again.
  - Admin replies (`replyToContactMessage`) are emailed first and stored as
    `ContactMessageReply` only once Resend accepts them. Reply-To is
    `reply+<replyToken>@INBOUND_REPLY_DOMAIN` (fallback: the clinic inbox);
    every reply is BCC'd to `promassageac@gmail.com`.
  - Customer replies arrive through `POST /api/email/inbound`
    (`inboundEmailService`): Svix signature verified on the raw body, stored
    once per Resend id as `ContactMessageInbound`, forwarded to the clinic inbox.
  - `ContactMessageDraft` holds one autosaved draft per conversation.

Assembled from two previously split locations: `Waitlist` logic lived inside
`modules/academy/`, `ContactMessage` logic lived in `shared/contact/`. Both are
lead records with the same shape (name / email / phone / status), so they now sit
in one module.

## Layering

Mirrors `modules/academy/` exactly:

```
page or form component
   └── server/actions/*    # "use server" — validate + authorize, the API surface
         └── services/*    # business logic
               └── repositories/*   # the ONLY files that touch prisma
                     └── types/*    # ORM-independent domain types
   validators/*            # Zod schemas for every external input
```

No `server/transport/` layer — CRM owns no email provider. When a contact
message is saved, `contactMessageService` asks the Marketing module to send the
sender an acknowledgement (page language) and the clinic a staff notice
(`ADMIN_NOTIFICATION_EMAIL`). Both are best-effort: the message is persisted
first, and a mail failure never fails the submission.

## Boundary (CONTRIBUTING.md §15)

CRM imports exactly one module: **`modules/marketing/`** (outbound email), itself
a leaf that imports nothing back. Otherwise its dependencies are `shared/`
(`db/prismaClient`, `auth/session`, `validators/common`, `actions/actionResult`),
`src/lib/siteUrl`, `src/i18n/requestLocale`, Prisma, and the framework. Any
module may still import CRM directly, and CRM must never import a consumer back;
the dependency chain stays one-way (`clinic → crm → marketing`).

One caveat: `Waitlist.courseId` is a nullable FK to the Academy module's
`Course` table. That relation exists **only at the database level** — no CRM code
reads or joins it, and `WaitlistEntry.courseId` is carried as a plain
`string | null`. If CRM ever needs real course data, that lookup belongs to the
caller or to `shared/`, not to a `modules/crm → modules/academy` import.

## Contents

| Path | Purpose |
|------|---------|
| `types/waitlist.ts` · `types/contactMessage.ts` | Domain types |
| `validators/waitlistSchema.ts` · `validators/contactMessageSchema.ts` | Zod input schemas |
| `repositories/waitlistRepository.ts` · `repositories/contactMessageRepository.ts` | Prisma access + row→domain mapping |
| `services/waitlistService.ts` · `services/contactMessageService.ts` | Business logic |
| `server/actions/waitlistActions.ts` · `server/actions/contactActions.ts` | Server actions (public submit + admin status update) |
| `components/admin/WaitlistStatusSelect.tsx` · `components/admin/ContactMessageStatusSelect.tsx` | Inline admin status controls |

Prisma models live in the single `prisma/schema.prisma`, under the
`CRM MODULE` banner.
