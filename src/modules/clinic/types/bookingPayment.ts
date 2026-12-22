// These two unions mirror the shared `PaymentStatus` / `PaymentProvider` Prisma
// enums. They are re-declared here rather than imported from the Academy
// module's `types/payment.ts`: the enums are shared at the database level only,
// and clinic code never imports academy code (CONTRIBUTING.md §15) — the same
// arrangement as `Waitlist.courseId` in the CRM module.

export type BookingPaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type BookingPaymentProvider = "square" | "manual";

/**
 * What is owed for an appointment, and later what was collected. v0 rows start
 * `pending` / `manual` and are settled by an admin recording an in-person
 * payment; `providerRef` stays null until a Square flow exists.
 */
export interface BookingPayment {
  id: string;
  appointmentId: string;
  amountCents: number;
  currency: string;
  status: BookingPaymentStatus;
  provider: BookingPaymentProvider;
  providerRef: string | null;

  // --- in-person collection audit trail ---
  paidAt: Date | null;
  collectedByUserId: string | null;
  /** Free text: "cash", "debit", "Square POS". */
  methodNote: string | null;

  createdAt: Date;
  updatedAt: Date;
}
