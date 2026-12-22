import { randomBytes, randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db/prismaClient";
import type { Appointment as PrismaAppointment } from "@prisma/client";
import type { Appointment, AppointmentStatus } from "@/modules/clinic/types/appointment";
import { NotFoundError, SlotUnavailableError } from "@/modules/clinic/constants/errors";
import type { ServiceSlug } from "@/data/serviceBase";

// Data access for Appointment. ONLY this layer imports `prisma`; overlap and
// room-capacity rules live in the availability service — this file just reads
// and writes rows (CONTRIBUTING.md §6).

export interface CreateAppointmentData {
  locationId: string;
  practitionerId: string;
  serviceSlug: ServiceSlug;
  // Snapshot taken by the caller from the catalog at booking time.
  serviceNameEn: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  startsAt: Date;
  endsAt: Date;
  clientFirstName: string;
  clientLastName: string;
  clientEmail: string;
  clientPhone: string;
  clientNotes: string | null;
  clientLocale: string;
}

// Codes are generated here, next to the unique constraints that police them —
// the same arrangement as `certificateNumber` in the Academy module. The
// alphabet omits I/O/0/1 so a code read over the phone is unambiguous.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const MAX_CODE_ATTEMPTS = 8;

function generateConfirmationCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function generateCancellationToken(): string {
  return randomBytes(32).toString("hex");
}

/** Name of the partial unique index that guards live slots (schema.prisma, model Appointment). */
const ACTIVE_SLOT_INDEX = "Appointment_practitionerId_startsAt_active_key";

/**
 * What a P2002 was about, as a list of tokens.
 *
 * `meta.target` is normally an array of FIELD NAMES — including for the partial
 * live-slot index, which Prisma cannot see in the schema yet still reports as
 * `["practitionerId","startsAt"]` (verified against Postgres). Because that
 * mapping is not contractual for an index Prisma has never heard of, a bare
 * string (the index name) is normalized here too.
 */
function uniqueViolationTargets(error: unknown): string[] {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return [];
  }
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.filter((entry): entry is string => typeof entry === "string");
  return typeof target === "string" ? [target] : [];
}

function isUniqueViolationOn(error: unknown, field: string): boolean {
  return uniqueViolationTargets(error).some((token) => token === field);
}

/**
 * True when the live-slot race guard fired: another CONFIRMED booking already
 * holds this practitioner + start time. Cancelled rows are outside the index, so
 * unlike the old full unique constraint this can no longer fire for a slot that
 * was merely cancelled — it now means what it says.
 */
function isSlotCollision(error: unknown): boolean {
  return uniqueViolationTargets(error).some(
    (token) =>
      token === "practitionerId" ||
      token === "startsAt" ||
      // Fallback for the index-name shape (see `uniqueViolationTargets`).
      token === ACTIVE_SLOT_INDEX
  );
}

/** Map a Prisma row → the ORM-independent domain `Appointment`. */
function toDomain(row: PrismaAppointment): Appointment {
  return {
    id: row.id,
    locationId: row.locationId,
    practitionerId: row.practitionerId,
    serviceSlug: row.serviceSlug,
    serviceNameEn: row.serviceNameEn,
    durationMinutes: row.durationMinutes,
    priceCents: row.priceCents,
    currency: row.currency,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    status: row.status,
    clientFirstName: row.clientFirstName,
    clientLastName: row.clientLastName,
    clientEmail: row.clientEmail,
    clientPhone: row.clientPhone,
    clientNotes: row.clientNotes,
    clientLocale: row.clientLocale,
    confirmationCode: row.confirmationCode,
    cancellationToken: row.cancellationToken,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Book a slot. Status defaults to `confirmed` in the schema — payment does not
 * gate confirmation in v0.
 *
 * Two unique indexes can reject the insert, and they mean opposite things: a
 * `confirmationCode`/`cancellationToken` collision is bad luck and is retried
 * with fresh codes, while a collision on the partial live-slot index means
 * another client won the slot and must surface as `SlotUnavailableError`.
 */
export async function createAppointment(data: CreateAppointmentData): Promise<Appointment> {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    try {
      const row = await prisma.appointment.create({
        data: {
          ...data,
          confirmationCode: generateConfirmationCode(),
          cancellationToken: generateCancellationToken(),
        },
      });
      return toDomain(row);
    } catch (error) {
      if (isSlotCollision(error)) throw new SlotUnavailableError();
      const isCodeCollision =
        isUniqueViolationOn(error, "confirmationCode") ||
        isUniqueViolationOn(error, "cancellationToken");
      if (!isCodeCollision) throw error;
    }
  }
  throw new Error("Could not generate a unique appointment confirmation code");
}

/** The `BookingPayment` half of a booking — what the client owes on arrival. */
export interface CreateAppointmentPaymentData {
  amountCents: number;
  currency: string;
}

/**
 * Book a slot AND open its payment row atomically.
 *
 * The only place this module writes two tables at once, and the reason is that
 * an appointment with no `BookingPayment` is invisible to the reconciliation
 * list — the client would be treated and never billed. Retry semantics are
 * identical to `createAppointment`; the transaction just widens what a retry
 * rolls back. The payment row's `status`/`provider` come from the schema
 * defaults (`pending` / `manual`).
 */
export async function createAppointmentWithPayment(
  data: CreateAppointmentData,
  payment: CreateAppointmentPaymentData
): Promise<Appointment> {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    try {
      const row = await prisma.$transaction(async (tx) => {
        const created = await tx.appointment.create({
          data: {
            ...data,
            confirmationCode: generateConfirmationCode(),
            cancellationToken: generateCancellationToken(),
          },
        });
        await tx.bookingPayment.create({
          data: {
            appointmentId: created.id,
            amountCents: payment.amountCents,
            currency: payment.currency,
          },
        });
        return created;
      });
      return toDomain(row);
    } catch (error) {
      if (isSlotCollision(error)) throw new SlotUnavailableError();
      const isCodeCollision =
        isUniqueViolationOn(error, "confirmationCode") ||
        isUniqueViolationOn(error, "cancellationToken");
      if (!isCodeCollision) throw error;
    }
  }
  throw new Error("Could not generate a unique appointment confirmation code");
}

export async function findAppointmentById(id: string): Promise<Appointment | null> {
  const row = await prisma.appointment.findUnique({ where: { id } });
  return row ? toDomain(row) : null;
}

/** Public confirmation page lookup. */
export async function findAppointmentByConfirmationCode(
  confirmationCode: string
): Promise<Appointment | null> {
  const row = await prisma.appointment.findUnique({ where: { confirmationCode } });
  return row ? toDomain(row) : null;
}

/** Self-serve cancel link lookup — the token is the bearer credential. */
export async function findAppointmentByCancellationToken(
  cancellationToken: string
): Promise<Appointment | null> {
  const row = await prisma.appointment.findUnique({ where: { cancellationToken } });
  return row ? toDomain(row) : null;
}

/**
 * Appointments for one therapist that overlap [from, to). A row overlaps when it
 * starts before the window ends and ends after the window starts; `endsAt`
 * excludes the practitioner buffer, which the availability service adds on top.
 * Cancelled rows are excluded — they no longer occupy time.
 */
export async function findAppointmentsByPractitionerInRange(
  practitionerId: string,
  from: Date,
  to: Date
): Promise<Appointment[]> {
  const rows = await prisma.appointment.findMany({
    where: {
      practitionerId,
      status: { not: "cancelled" },
      startsAt: { lt: to },
      endsAt: { gt: from },
    },
    orderBy: { startsAt: "asc" },
  });
  return rows.map(toDomain);
}

/** Same window query across a whole clinic — feeds the treatment-room count. */
export async function findAppointmentsByLocationInRange(
  locationId: string,
  from: Date,
  to: Date
): Promise<Appointment[]> {
  const rows = await prisma.appointment.findMany({
    where: {
      locationId,
      status: { not: "cancelled" },
      startsAt: { lt: to },
      endsAt: { gt: from },
    },
    orderBy: { startsAt: "asc" },
  });
  return rows.map(toDomain);
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus
): Promise<Appointment> {
  try {
    const row = await prisma.appointment.update({ where: { id }, data: { status } });
    return toDomain(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new NotFoundError("Appointment");
    }
    throw error;
  }
}
