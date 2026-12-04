import { getEmailConfigStatus } from "@/modules/marketing/server/email/emailConfig";
import { deliverSafely } from "@/modules/marketing/services/safeDelivery";
import {
  renderHealthFormAdminNotice,
  renderHealthFormReceipt,
} from "@/modules/marketing/templates/healthFormEmails";
import type { EmailDeliveryOutcome } from "@/modules/marketing/types/email";
import type {
  HealthFormAdminNoticeArgs,
  HealthFormReceiptArgs,
} from "@/modules/marketing/types/healthFormEmail";

// Health intake notifications — best-effort, never throw (see safeDelivery).

export async function sendHealthFormReceipt({
  to,
  ...args
}: HealthFormReceiptArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("healthForm.receipt", to, () => renderHealthFormReceipt(args));
}

export async function sendHealthFormAdminNotice(
  args: HealthFormAdminNoticeArgs
): Promise<EmailDeliveryOutcome> {
  return deliverSafely("healthForm.adminNotice", getEmailConfigStatus().adminEmail, () =>
    renderHealthFormAdminNotice(args)
  );
}
