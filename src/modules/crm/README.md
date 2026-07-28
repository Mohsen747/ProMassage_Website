# CRM module

Owns **lead capture and manual follow-up** — the two places a stranger's contact
details enter the system:

- **`Waitlist`** — program interest submitted from `/academy/schedule`, worked in `/admin/waitlist`
- **`ContactMessage`** — the public `/contact` form, worked in `/admin/messages`

Assembled from two previously split locations: `Waitlist` logic lived inside
`modules/education/`, `ContactMessage` logic lived in `shared/contact/`. Both are
lead records with the same shape (name / email / phone / status), so they now sit
in one module.

## Layering

Mirrors `modules/education/` exactly:

```
page or form component
   └── server/actions/*    # "use server" — validate + authorize, the API surface
         └── services/*    # business logic
               └── repositories/*   # the ONLY files that touch prisma
                     └── types/*    # ORM-independent domain types
   validators/*            # Zod schemas for every external input
```

No `server/transport/` layer (the marketing module's shape) — CRM has no outbound
provider; it only persists.

## Boundary — leaf module (CONTRIBUTING.md §15)

CRM imports from **no other module**. Its only dependencies are `shared/`
(`db/prismaClient`, `auth/session`, `validators/common`, `actions/actionResult`),
Prisma, and the framework. It therefore qualifies for the §15 leaf-module
exception, on the same terms as `modules/marketing/`: any module may import CRM
directly, and CRM must never import a consumer back.

One caveat: `Waitlist.courseId` is a nullable FK to the Education module's
`Course` table. That relation exists **only at the database level** — no CRM code
reads or joins it, and `WaitlistEntry.courseId` is carried as a plain
`string | null`. If CRM ever needs real course data, that lookup belongs to the
caller or to `shared/`, not to a `modules/crm → modules/education` import.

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
