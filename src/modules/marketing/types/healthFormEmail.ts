import type { EmailLocale } from "@/modules/marketing/types/email";

// Argument types for health-intake notifications. By design they carry NO
// health answers: the client gets a receipt, staff get a link to the admin.

export interface HealthFormReceiptArgs {
  to: string;
  locale: EmailLocale;
  firstName: string;
}

export interface HealthFormAdminNoticeArgs {
  /** "First L." — enough for staff to recognise, no more. */
  clientDisplayName: string;
  adminUrl: string;
}
