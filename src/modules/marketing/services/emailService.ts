import {
  forwardReceivedEmail,
  getReceivedEmail,
  sendEmail,
  verifyWebhook,
  type WebhookSignatureHeaders,
} from "@/modules/marketing/server/email/resendClient";
import {
  CONTACT_REPLY_TO_EMAIL,
  getEmailConfigStatus,
} from "@/modules/marketing/server/email/emailConfig";
import { deliverSafely } from "@/modules/marketing/services/safeDelivery";
import { renderPasswordResetEmail } from "@/modules/marketing/templates/passwordResetEmail";
import {
  renderContactAcknowledgement,
  renderContactAdminNotice,
  renderContactReply,
} from "@/modules/marketing/templates/contactEmails";
import {
  renderBookingCancellation,
  renderBookingConfirmation,
  renderTherapistBookingAlert,
  renderTherapistCancellation,
} from "@/modules/marketing/templates/bookingEmails";
import { renderEnrollmentConfirmation } from "@/modules/marketing/templates/enrollmentEmails";
import type {
  BookingCancellationArgs,
  BookingConfirmationArgs,
  ContactAcknowledgementArgs,
  ContactAdminNoticeArgs,
  ContactReplyArgs,
  EmailDeliveryOutcome,
  EnrollmentConfirmationArgs,
  PasswordResetEmailArgs,
  ReceivedEmail,
  ReceivedEmailEvent,
  SendEmailResult,
  TherapistBookingAlertArgs,
  TherapistCancellationArgs,
} from "@/modules/marketing/types/email";

// The Marketing module's outbound-email API. Other modules call these functions
// and never touch a template or the transport directly — same rule the academy
// module applies to its repositories.
//
// Password reset keeps its original contract (it throws, and the reset flow
// handles that). Every NOTIFICATION below is best-effort via `deliverSafely`:
// it resolves to an outcome and never throws.

export async function sendPasswordResetEmail({
  to,
  firstName,
  resetUrl,
}: PasswordResetEmailArgs): Promise<SendEmailResult> {
  return sendEmail(to, renderPasswordResetEmail({ firstName, resetUrl }));
}

/** True when Resend is configured; admin replies refuse to start otherwise. */
export function canSendEmail(): boolean {
  return getEmailConfigStatus().canSend;
}

/**
 * Admin reply to a contact message. Unlike the notifications below this one
 * THROWS on failure: the admin is waiting for the result and must know whether
 * the email actually went out. Replies land in the clinic inbox (Reply-To).
 */
export async function sendContactReply({
  to,
  replyTo,
  ...args
}: ContactReplyArgs): Promise<SendEmailResult> {
  return sendEmail(to, renderContactReply(args), { replyTo, bcc: CONTACT_REPLY_TO_EMAIL });
}

function adminInbox(): string | null {
  return getEmailConfigStatus().adminEmail;
}

export async function sendContactAcknowledgement({
  to,
  replyTo,
  ...args
}: ContactAcknowledgementArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("contact.acknowledgement", to, () => renderContactAcknowledgement(args), {
    replyTo,
  });
}

export async function sendContactAdminNotice(
  args: ContactAdminNoticeArgs
): Promise<EmailDeliveryOutcome> {
  return deliverSafely("contact.adminNotice", adminInbox(), () => renderContactAdminNotice(args));
}

export async function sendBookingConfirmation({
  to,
  ...args
}: BookingConfirmationArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("booking.confirmation", to, () => renderBookingConfirmation(args));
}

export async function sendTherapistBookingAlert({
  to,
  ...args
}: TherapistBookingAlertArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("booking.therapistAlert", to, () => renderTherapistBookingAlert(args));
}

export async function sendBookingCancellation({
  to,
  ...args
}: BookingCancellationArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("booking.cancellation", to, () => renderBookingCancellation(args));
}

export async function sendTherapistCancellation({
  to,
  ...args
}: TherapistCancellationArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("booking.therapistCancellation", to, () => renderTherapistCancellation(args));
}

export async function sendEnrollmentConfirmation({
  to,
  ...args
}: EnrollmentConfirmationArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("enrollment.confirmation", to, () => renderEnrollmentConfirmation(args));
}

// ── Inbound email (customer replies) ────────────────────────────────────────

/** Signature-checked webhook event; throws when the signature is invalid. */
export function verifyInboundWebhook(
  payload: string,
  headers: WebhookSignatureHeaders,
  webhookSecret: string
): ReceivedEmailEvent | { type: string } {
  return verifyWebhook(payload, headers, webhookSecret);
}

export async function fetchReceivedEmail(emailId: string): Promise<ReceivedEmail> {
  return getReceivedEmail(emailId);
}

/** Forward an untouched copy of a received email to the clinic inbox. */
export async function forwardReceivedEmailCopy(emailId: string): Promise<EmailDeliveryOutcome> {
  try {
    await forwardReceivedEmail(emailId, CONTACT_REPLY_TO_EMAIL);
    return "sent";
  } catch (error) {
    const kind = error instanceof Error ? error.name : "UnknownError";
    console.error(`[email] inbound.forwardCopy: failed (${kind})`);
    return "failed";
  }
}
