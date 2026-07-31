# Clinic module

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

Built so far: **types + repositories**. Validators, services, server actions and
UI are not written yet.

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
