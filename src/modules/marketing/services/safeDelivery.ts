import { sendEmail, type SendEmailOptions } from "@/modules/marketing/server/email/resendClient";
import { getEmailConfigStatus } from "@/modules/marketing/server/email/emailConfig";
import type { EmailContent, EmailDeliveryOutcome } from "@/modules/marketing/types/email";

// Best-effort delivery for notifications. NEVER throws: the user's action
// (booking, enrolling, submitting a form) has already succeeded, and a missing
// key or a provider outage must not turn that success into an error page.
//
// Logs carry only the notification label and the outcome — never a recipient
// address, a name, or any part of the body, because bodies can contain personal
// or health information.

export async function deliverSafely(
  label: string,
  to: string | null,
  render: () => EmailContent,
  options: SendEmailOptions = {}
): Promise<EmailDeliveryOutcome> {
  if (!getEmailConfigStatus().canSend) {
    console.warn(`[email] ${label}: skipped (RESEND_API_KEY / EMAIL_FROM not set)`);
    return "skipped_not_configured";
  }
  if (!to) {
    console.warn(`[email] ${label}: skipped (no recipient configured)`);
    return "skipped_no_recipient";
  }

  try {
    await sendEmail(to, render(), options);
    return "sent";
  } catch (error) {
    const kind = error instanceof Error ? error.name : "UnknownError";
    console.error(`[email] ${label}: failed (${kind})`);
    return "failed";
  }
}
