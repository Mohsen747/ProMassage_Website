import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db/prismaClient";
import type { BookingPayment as PrismaBookingPayment } from "@prisma/client";
import type {
  BookingPayment,
  BookingPaymentProvider,
  BookingPaymentStatus,
} from "@/modules/clinic/types/bookingPayment";
import { NotFoundError } from "@/modules/clinic/constants/errors";

// Data access for BookingPayment. ONLY this layer imports `prisma`
// (CONTRIBUTING.md §6). There is no payment gateway in the v0 flow: a row
// records what is owed, then what an admin collected in person.

export interface CreateBookingPaymentData {
  appointmentId: string;
  amountCents: number;
  currency: string;
  /** Defaults to `manual` in the schema; pass `square` only for an online flow. */
  provider?: BookingPaymentProvider;
  providerRef?: string | null;
}

/** What an admin records when money changes hands at the front desk. */
export interface SettleBookingPaymentData {
  status: BookingPaymentStatus;
  /** "cash", "debit", "Square POS". */
  methodNote?: string | null;
  collectedByUserId?: string | null;
  /** Defaults to now when the new status is `paid`. */
  paidAt?: Date | null;
}

/** Map a Prisma row → the ORM-independent domain `BookingPayment`. */
function toDomain(row: PrismaBookingPayment): BookingPayment {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    amountCents: row.amountCents,
    currency: row.currency,
    status: row.status,
    provider: row.provider,
    providerRef: row.providerRef,
    paidAt: row.paidAt,
    collectedByUserId: row.collectedByUserId,
    methodNote: row.methodNote,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function createBookingPayment(
  data: CreateBookingPaymentData
): Promise<BookingPayment> {
  const row = await prisma.bookingPayment.create({
    data: {
      appointmentId: data.appointmentId,
      amountCents: data.amountCents,
      currency: data.currency,
      ...(data.provider ? { provider: data.provider } : {}),
      providerRef: data.providerRef ?? null,
      // status defaults to `pending` in the schema.
    },
  });
  return toDomain(row);
}

/** One payment per appointment — `appointmentId` is unique. */
export async function findBookingPaymentByAppointment(
  appointmentId: string
): Promise<BookingPayment | null> {
  const row = await prisma.bookingPayment.findUnique({ where: { appointmentId } });
  return row ? toDomain(row) : null;
}

export interface BookingPaymentQueryOptions {
  /**
   * Include payments whose appointment was cancelled. Off by default: nothing is
   * owed for a treatment that never happened, and `PaymentStatus` has no
   * `cancelled` value to move those rows to, so they would otherwise sit in the
   * unpaid list forever.
   */
  includeCancelledAppointments?: boolean;
}

/**
 * Bookings at a given payment status, oldest first — the admin reconciliation
 * view.
 *
 * The cancelled-appointment exclusion is a relation filter here rather than a
 * post-fetch filter in the service: the service layer has no appointment data to
 * filter on, so doing it there would mean either a second query per payment or
 * widening the repository's return type to carry appointment status. One
 * indexed join is cheaper and keeps the row-shaping decision where prisma lives.
 */
export async function findBookingPaymentsByStatus(
  status: BookingPaymentStatus,
  options: BookingPaymentQueryOptions = {}
): Promise<BookingPayment[]> {
  const rows = await prisma.bookingPayment.findMany({
    where: {
      status,
      ...(options.includeCancelledAppointments
        ? {}
        : { appointment: { status: { not: "cancelled" } } }),
    },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toDomain);
}

/**
 * Record collection (or a correction) against an appointment's payment.
 * `paidAt` is stamped automatically when moving to `paid` and cleared when
 * moving away from it, so the audit trail cannot claim a payment time for a
 * row that is no longer paid.
 */
export async function settleBookingPayment(
  appointmentId: string,
  data: SettleBookingPaymentData
): Promise<BookingPayment> {
  const paidAt =
    data.paidAt !== undefined ? data.paidAt : data.status === "paid" ? new Date() : null;

  try {
    const row = await prisma.bookingPayment.update({
      where: { appointmentId },
      data: {
        status: data.status,
        paidAt,
        ...(data.methodNote !== undefined ? { methodNote: data.methodNote } : {}),
        ...(data.collectedByUserId !== undefined
          ? { collectedByUserId: data.collectedByUserId }
          : {}),
      },
    });
    return toDomain(row);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new NotFoundError("BookingPayment");
    }
    throw error;
  }
}
