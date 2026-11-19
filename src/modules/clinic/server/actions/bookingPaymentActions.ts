"use server";

import { revalidatePath } from "next/cache";
import {
  bookingPaymentFilterSchema,
  recordBookingPaymentSchema,
} from "@/modules/clinic/validators/bookingPaymentSchema";
import * as bookingPaymentService from "@/modules/clinic/services/bookingPaymentService";
import type { BookingPayment } from "@/modules/clinic/types/bookingPayment";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";

// Admin reconciliation (/admin/clinic/payments). v0 settles in person, so there
// is no gateway and no webhook: these actions record what a human collected.

/**
 * Record (or correct) what was collected. `collectedByUserId` is taken from the
 * session and passed as the service's second argument, which wins over anything
 * in the payload — "who took the money" is not a client-assertable field, even
 * though the schema keeps it optional for backfills.
 */
export async function recordBookingPaymentAction(
  input: unknown
): Promise<ActionResult<BookingPayment>> {
  const admin = await requireRole("admin");
  return runAction({
    schema: recordBookingPaymentSchema,
    input,
    handler: async (data) => {
      const payment = await bookingPaymentService.recordBookingPayment(data, admin.id);
      revalidatePath("/admin/clinic/payments");
      return payment;
    },
  });
}

/** Reconciliation list — defaults to everything still owed, oldest first. */
export async function listBookingPaymentsAction(
  input: unknown
): Promise<ActionResult<BookingPayment[]>> {
  await requireRole("admin");
  return runAction({
    schema: bookingPaymentFilterSchema,
    input,
    handler: (filter) => bookingPaymentService.listBookingPayments(filter),
  });
}
