# Health form — launch checklist

The client health form (`/health-form`, `/fa/health-form`) is built but
**switched off**. It stays off until every item below has a decision and
someone sets `HEALTH_FORM_ENABLED=true` in the hosting environment
(see "Switching it on" at the end).

This list does **not** give legal advice and does not contain approved
wording. It lists the decisions the business owner needs to make. Several of
them should be confirmed with a privacy or legal professional familiar with
Quebec's private-sector privacy law (often called Law 25) and with any
professional association the therapists belong to. Where an item says "confirm
with a professional", the code makes no assumption about the answer.

Each item has a **Decision** line to fill in.

---

## A. Wording still marked as placeholder

### A1. The three consent statements
**Where:** `src/modules/health/config/healthFormFields.ts` →
`HEALTH_CONSENT_STATEMENTS` (ids `accuracy`, `treatment`, `privacy`), in
English and Persian. Each starts with `[PLACEHOLDER — replace with approved
wording]` (Persian: `[متن موقت — …]`).

**Context:** clients tick all three and type their name to sign. The stored
record keeps `consentGiven`, the typed name, the time, and `formVersion`, so
it is possible to tell later which wording a client saw.

**Options:**
- Use wording the clinic already uses on its paper intake form, reviewed for the online context.
- Have a professional draft or review new wording.
- Change the number of statements (add or remove entries in the same file).

**After deciding:** replace both languages, remove the placeholder markers,
and bump `HEALTH_FORM_VERSION`.

**Decision:** ______

### A2. Retention period
**Where:** `src/modules/health/README.md` → "Retention (decision needed)":
`RETENTION PERIOD: [PLACEHOLDER — to be set by the business owner]`.

**Context:** today nothing is deleted automatically. Submissions stay in the
database until removed by hand.

**Options:**
- A fixed period after the last visit (length to confirm with a professional and with any association record-keeping rule).
- Keep as long as the client is active, then delete after a set period.
- Whatever period applies to the clinic's existing paper files, if one is already defined.

**Follow-up once decided:** a scheduled purge (not built yet) and a note in the
privacy notice.

**Decision:** ______

### A3. Person responsible for personal information
**Where:** `src/modules/health/README.md`:
`Person responsible for personal information: [PLACEHOLDER]`.

**Context:** someone needs to own access requests, corrections, deletions and
incidents for this data. Confirm with a professional what this role requires
and whether their title and contact details must be published.

**Options:** the owner; a named manager; an outside service.

**Decision:** ______

### A4. Persian (and English) question wording
**Where:** same config file, every `label` and option. The header says the
wording is "a starting draft … NOT reviewed legal or clinical text" and the
Persian is machine-assisted.

**Options:** native-speaker review of Persian; clinical review of the questions
themselves (are these the right questions, is anything missing or unnecessary?).

**Decision:** ______

### A5. French form
**Context:** `/fr/health-form` shows French page text but the **questions in
English** (the form is FA/EN only). The French page intro says so.

**Options:** keep as is; add French question text (needs a `fr` entry on every
label — a code change); hide the French URL.

**Decision:** ______

---

## B. Privacy items to confirm with a professional

These describe what the code does today, so the professional can say whether
it is enough. Nothing here should be read as "this is compliant".

### B1. Consent
- What the client agrees to is only the three placeholder statements (A1).
- There is no separate privacy notice page on the site (no `/privacy` route
  exists). The form page shows one short sentence (`healthForm.privacyNote` in
  `src/messages/{en,fr,fa}/healthForm.ts`).
- **Confirm:** what the client must be told before submitting (purpose, who
  sees it, how long it is kept, where it is stored, their rights), and whether
  a full privacy notice page is needed and linked from the form.
- **Confirm:** how to handle clients who are minors (the form asks for date of
  birth but has no rule for minors).

**Decision:** ______

### B2. Retention and deletion
- See A2. No automatic deletion; no admin "delete" button yet.
- **Confirm:** the period, and how deletion must be done and recorded.

**Decision:** ______

### B3. Access and correction requests
- Clients cannot see or edit a submitted form. Staff can read it in
  `/admin/health-forms/[id]`; there is no export or edit screen.
- **Confirm:** how a client asks for access or correction, the response time,
  and whether a staff export or edit feature is needed.

**Decision:** ______

### B4. Who can read the forms
- Every account with the `admin` role can read every form. There is no
  therapist-only role, and no log of who opened which form (only who marked it
  "reviewed" and when).
- **Confirm:** whether all admins should see all forms, and whether an access
  log is needed.

**Decision:** ______

### B5. Breach / incident handling
- Nothing in the code detects or reports incidents.
- **Confirm:** what counts as an incident, who is told and when, and whether an
  incident register must be kept. Write the procedure down before launch.

**Decision:** ______

### B6. Where the data is stored and processed (Canada or not)
The data passes through these services. **Their regions are not verified** —
check each account's settings:

| Service | What it holds or sees | Region |
|---------|----------------------|--------|
| PostgreSQL database (`DATABASE_URL`; provider and region not checked) | Full submission, including health answers | unverified |
| Vercel (hosting, server functions) | Processes the submission in transit | unverified (function region) |
| Resend (email) | Client's first name and email address (receipt); "First L." (staff notice). No health answers. | unverified |

- **Confirm:** whether storing or processing outside Quebec / Canada is
  allowed for this data, and whether an assessment is required before doing
  so. If not allowed, move the database and function region before launch.

**Decision:** ______

### B7. Emails
- The client gets a receipt; staff get a notice with "First L." and a link. No
  health answers are ever emailed (enforced by
  `src/modules/marketing/__tests__/emailPrivacy.test.ts`).
- **Confirm:** that sending a receipt to the client's email is acceptable, and
  that `ADMIN_NOTIFICATION_EMAIL` points at an inbox only authorised staff read.

**Decision:** ______

---

## C. Operational checks before switching on

- [ ] All A and B decisions above are filled in.
- [ ] Consent wording replaced and `HEALTH_FORM_VERSION` bumped (A1).
- [ ] Migration `20261204130000_add_health_form_submission` applied to the
      production database through the normal deployment process (it has not
      been applied by this work).
- [ ] A test submission on staging: it appears in `/admin/health-forms`, the
      receipt and staff notice arrive and contain no health answers.
- [ ] Rate limits for the form are acceptable (`docs/abuse-protection.md`).
- [ ] QR codes printed from the live site **after** switching on (the QR admin
      page shows no codes while the form is off).

---

## Switching it on

Set the variable in the hosting provider's environment settings (on Vercel,
a change takes effect on the next deployment). The page reads it on every
request.

| Value | Effect |
|-------|--------|
| `HEALTH_FORM_ENABLED=true` | Form, submissions and QR codes are live. |
| `HEALTH_FORM_ENABLED=false` | "Coming soon" page; submissions refused; no QR codes. |
| not set | Off on every deployment (production and preview); on only under `next dev`. |

Code: `src/modules/health/config/launchFlag.ts`. The admin list and detail
pages stay available either way, so already stored forms remain readable.
