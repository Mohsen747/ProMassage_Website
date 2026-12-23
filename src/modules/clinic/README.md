# Clinic module

> **Currently switched off.** `POINTE_CLAIRE_ONLINE_BOOKING_ENABLED` in
> `src/config/booking.ts` is `false`. Every Book Now button links straight to the
> Kirkland JaneApp page, `/book` redirects there, and the public booking actions
> refuse requests. Confirmation, cancellation and every admin page still work.
> Set the flag to `true` to restore on-site booking; nothing was deleted.

Owns the **massage side of the business** — services, pricing, and, as of the
Clinic Booking v0 work, **in-house appointment booking**.

## Two locations, two booking systems

| Location | Booking | Presence here |
|----------|---------|---------------|
| **Hymus / Pointe-Claire** | In-house — this module | `Location`, `Practitioner`, availability, `Appointment`, `BookingPayment` |
| **Kirkland** | Outsourced to **JaneApp** (`gubenchiropractic.janeapp.com`) | None — deliberately not a `Location` row |

The JaneApp link stays in `siteConfig.ctas.bookingUrl` and remains the booking
path for Kirkland. Nothing about that flow moved into the database.

**v0 has no prepayment.** A client books a slot and pays in person (cash / debit
/ Square POS), so there is no payment gateway in this flow: `BookingPayment`
records what is **owed**, and later what was **collected**.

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

Built so far: **types + repositories + validators + services + server actions +
UI** (guest booking flow, confirmation and cancel pages, admin day sheet and
payments, therapist / weekly hours / time-off admin, and booking emails). Not
built yet: translated copy for the booking steps and pages.

## Booking emails

Sent through the Marketing module after the write commits, best-effort (a mail
failure never fails a booking or a cancellation) — see
`services/bookingNotificationService.ts`:

- **Booked** → client confirmation with the self-serve cancel link + therapist alert.
- **Cancelled** (self-serve link, or an admin moving the row into `cancelled`)
  → client notice + therapist notice. Completed / no-show send nothing.

Client emails use `Appointment.clientLocale`, the site language at booking time,
read server-side (`src/i18n/requestLocale.ts`) — never a form field. Added by the
additive migration `20261204120000_appointment_client_locale` (default `en`).
Therapist emails are English and carry only the client's name, the treatment,
the time, the location and the confirmation code. They **never** include the
client's notes, phone or email: notes are free text that can hold health
details. The alert links to the admin booking sheet for that day and therapist
(`/admin/clinic/appointments?date=…&practitionerId=…`), which shows notes and
contact details after sign-in.

## Therapist admin (`/admin/clinic/practitioners`)

Admins create therapists (name, notification email, bio, turnover buffer,
treatments offered, active flag), set their **weekly hours** at Hymus, and add
**dated overrides** (whole day off, blocked hours, or an extra shift). These are
the same `Practitioner`, `PractitionerService`, `AvailabilityRule` and
`AvailabilityException` rows `availabilityService` reads, so a save is live on
`/book` immediately.

A therapist appears in the public picker only when **active + at least one
treatment + at least one weekly shift**; the admin list shows which of these is
missing (`getBookingReadiness`). Saving weekly hours replaces only the
**open-ended** rules (no effective window); dated rules are left untouched.
Changing hours or adding time off never moves or cancels existing appointments.

## Booking policy (constants/index.ts)

| Rule | Value | Why |
|------|-------|-----|
| Slot grid | every 15 min | A cancellation leaves a gap other bookings can fill |
| Minimum notice | 2 h | Therapists have no login in v0 and read booking emails |
| Self-serve cancel cutoff | 24 h | Later than that is a phone call, not a silent row change |
| Buffer | `Practitioner.bufferMinutes`, both sides | Turnover honoured whether the new booking lands before or after |
| Room ceiling | `Location.treatmentRoomCount`, raw intervals | Buffer is a therapist's turnover, not the room's |

**DST.** Availability is stored as minutes from *local* midnight and converted
through `Location.timezone` at query time. A local time that does not exist (the
spring-forward hour) is dropped from the slot list; a local time that happens
twice (fall-back) resolves to the **first** occurrence. Both live in
`services/slotMath.ts:localMinutesToUtc`.

## Boundary (CONTRIBUTING.md §15)

- `modules/clinic/**` never imports from `modules/academy/**`, and vice versa.
  Its dependencies are `shared/` (`db/prismaClient`, `errors/appError`), the
  static catalog in `src/data/serviceBase.ts`, Prisma, and the framework.
- Clinic is **not** a leaf module — it owns domain data, so it may import
  `modules/crm/` and `modules/marketing/`, but never the reverse.
- `BookingPayment.status` / `.provider` reuse the shared `PaymentStatus` /
  `PaymentProvider` Prisma enums. That sharing exists **only at the database
  level** — `types/bookingPayment.ts` re-declares the unions rather than
  importing the Academy module's `types/payment.ts`, the same arrangement as
  `Waitlist.courseId` in CRM.

## Two deliberate shortcuts

- **No `Room` model.** `Location.treatmentRoomCount` caps concurrent
  appointments instead; Hymus has one treatment room.
- **No `Service` table.** `serviceSlug` references `SERVICE_SLUGS` in
  `src/data/serviceBase.ts`, which stays the source of truth for clinic names,
  durations and prices (CLAUDE.md). The DB cannot enforce it, so validators check
  the slug on write, and appointments snapshot name/duration/price at booking
  time rather than re-reading the catalog.

## Contents

| Path | Purpose |
|------|---------|
| `types/*.ts` | Domain types (`location`, `practitioner`, `availability`, `appointment`, `bookingPayment`) |
| `constants/errors.ts` | `ClinicError`, `NotFoundError`, `SlotUnavailableError` |
| `repositories/locationRepository.ts` | Lookup by slug/id, active locations |
| `repositories/practitionerRepository.ts` | Lookup by id/slug, by location, by service |
| `repositories/availabilityRepository.ts` | Weekly rules + dated exceptions |
| `repositories/appointmentRepository.ts` | Booking, code/token lookups, range queries, status |
| `repositories/bookingPaymentRepository.ts` | Amount owed, in-person settlement |
| `constants/index.ts` | Booking policy numbers (grid, lead time, cutoff) |
| `validators/appointmentSchema.ts` | Booking form, confirmation code, cancel token, admin status/range |
| `validators/availabilitySchema.ts` | Local calendar-date slot queries |
| `validators/practitionerSchema.ts` | Admin therapist form |
| `validators/scheduleSchema.ts` | Weekly hours (no same-day overlap) and dated overrides |
| `validators/bookingPaymentSchema.ts` | Admin "record payment" input |
| `services/slotMath.ts` | Pure timezone + interval arithmetic (no DB, no clock) |
| `services/serviceCatalog.ts` | Catalog slug → booking snapshot (name, minutes, cents) |
| `services/availabilityService.ts` | Slot generation, conflict/buffer/room rules, `assertSlotAvailable` |
| `services/appointmentService.ts` | Booking orchestration + admin status changes |
| `services/cancellationService.ts` | Self-serve cancel by bearer token (see its header for why it is separate) |
| `services/bookingPaymentService.ts` | In-person settlement, reconciliation list |
| `services/practitionerAdminService.ts` | Admin: therapists, weekly hours, time off, booking readiness |
| `services/clinicDirectoryService.ts` | Read-only picker data: Hymus location, active therapists, offered treatments |
| `server/actions/bookingActions.ts` | Public, guest-only: submit a booking, look up a confirmation, list slots |
| `server/actions/cancellationActions.ts` | Public: preview and confirm a self-serve cancel by token |
| `server/actions/directoryActions.ts` | Public: picker data for the booking sheet |
| `server/actions/appointmentAdminActions.ts` | Admin: day sheet range, status changes |
| `server/actions/practitionerAdminActions.ts` | Admin: create/update therapist, weekly hours, time off |
| `server/actions/bookingPaymentActions.ts` | Admin: record an in-person payment, list payments for reconciliation |
| `hooks/useBookingFlow.ts` | Client state for the four booking steps |
| `components/*` | Booking flow, slot picker, guest form, cancel form, location choice, sheet content |
| `components/admin/*` | Appointment status buttons, record-payment button |

Routes: `/book`, `/book/confirmation/[code]`, `/book/cancel/[token]`,
`/admin/clinic/appointments`, `/admin/clinic/payments`,
`/admin/clinic/practitioners` (+ `/new`, `/[id]`). Every Book Now button
on the site opens the location sheet (`src/components/booking/`), which sends
Kirkland to JaneApp and shows the in-house flow for Hymus.

Pages (`src/app/[locale]/{services,pricing,about,contact,faq}`) and the content
data files (`src/data/{serviceBase,services,servicesLocale}.ts`) still live where
they always have; relocating them under this folder remains an optional refactor.

Prisma models live in the single `prisma/schema.prisma`, under the
`CLINIC MODULE` banner.

## One constraint Prisma cannot see

Double-booking is guarded by a **partial** unique index that the schema DSL
cannot express, so it lives only in migration SQL
(`20260729103000_appointment_partial_unique_active_slot`):

```sql
CREATE UNIQUE INDEX "Appointment_practitionerId_startsAt_active_key"
  ON "Appointment"("practitionerId", "startsAt")
  WHERE "status" <> 'cancelled';
```

It replaced a plain `@@unique([practitionerId, startsAt])` that also counted
cancelled rows, which permanently burned a slot the moment anyone cancelled it.
`prisma db pull` will silently drop the index from the schema comment — don't
run it without restoring both.
