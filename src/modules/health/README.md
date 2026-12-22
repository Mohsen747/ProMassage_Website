# Health module

Owns the **client health intake form**: the public bilingual (FA/EN) form opened
from a QR code at the clinic, its storage, and the admin view. This is
**sensitive personal health information**; the rules below are part of the
feature, not suggestions.

## Routes

| Route | Who | Purpose |
|-------|-----|---------|
| `/health-form` · `/fa/health-form` · `/fr/health-form` | public | The form (questions in Persian on `/fa`, English otherwise; page text in all three locales). `noindex`, not in the sitemap or navigation. |
| `/admin/health-forms` | admin | List — name, email, date, status only. No health answers. |
| `/admin/health-forms/[id]` | admin | One submission, with "Mark as reviewed" (stores who and when). |
| `/admin/health-forms/qr` | admin | Printable QR codes (EN and FA) for reception. |

## Launch guard — off until `HEALTH_FORM_ENABLED=true`

The public form is closed until the launch checklist
(`docs/health-form-launch-checklist.md`) is complete and the environment
variable `HEALTH_FORM_ENABLED` is set to `true`. While closed
(`config/launchFlag.ts`): the public page shows a neutral "coming soon"
notice, `submitHealthFormAction` refuses every submission
(`HEALTH_FORM_CLOSED`) before validating, storing or emailing anything, and the
QR admin page shows no codes. Unset means off on every deployment and on only
under `next dev`. Admin list and detail pages work either way.

## Changing the form

Edit **`config/healthFormFields.ts`** only. The page, validation
(`validators/healthFormSchema.ts`, generated from the config) and the admin view
all follow. Answers are stored as JSON keyed by field `id`, so **no migration**
is needed. Bump `HEALTH_FORM_VERSION` on every change; never rename an existing
`id` (old answers keep the old key and appear under "Other answers").

The consent statements in that file are **placeholders** and must be replaced
with approved wording before launch. Persian labels need a native review. Every
open decision is listed in `docs/health-form-launch-checklist.md`.

## Privacy rules

- **Access:** only users with the `admin` role (middleware + `/admin` layout +
  `requireRole` on every page and action). Every admin account can read every
  form; there is no finer-grained role yet.
- **Never logged:** no code in this module logs answers. Email failures log only
  a label (`[email] healthForm.receipt: failed`), never an address or content.
- **Never emailed:** the client receipt and the staff notice contain no health
  answers. The staff notice gives "First L." and a link to the admin page.
- **Never echoed:** the public action returns only the new id.
- **Not cached / not indexed:** admin pages are `force-dynamic` and `noindex`.
- **Minimal list view:** the list query selects identity columns only.

## Retention (decision needed)

There is **no automatic deletion**. Submissions stay until removed. The retention
period, deletion process and handling of access or correction requests must be
decided by the business owner against their obligations (for example Quebec's
private-sector privacy law, Law 25, and any professional association
record-keeping rules). Until that decision is made:

- RETENTION PERIOD: **[PLACEHOLDER — to be set by the business owner]**
- Person responsible for personal information: **[PLACEHOLDER]**

Adding a scheduled purge, an access log, or a per-admin permission are natural
follow-ups once those decisions exist.

## Layering and boundary

Same layering as the clinic module (`types → repositories → services →
server/actions → components`). The `qrcode` package is imported only in
`server/qr/qrCode.ts`. This module imports `modules/marketing/` (a leaf, for
email) and nothing else; nothing imports it except its pages.

Model: `HealthFormSubmission` in `prisma/schema.prisma` (HEALTH MODULE banner),
migration `20261204130000_add_health_form_submission` (additive).
