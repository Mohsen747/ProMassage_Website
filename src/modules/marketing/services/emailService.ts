import { sendEmail } from "@/modules/marketing/server/email/resendClient";
import { getEmailConfigStatus } from "@/modules/marketing/server/email/emailConfig";
import { deliverSafely } from "@/modules/marketing/services/safeDelivery";
import { renderPasswordResetEmail } from "@/modules/marketing/templates/passwordResetEmail";
import {
  renderContactAcknowledgement,
  renderContactAdminNotice,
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
  EmailDeliveryOutcome,
  EnrollmentConfirmationArgs,
  PasswordResetEmailArgs,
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

function adminInbox(): string | null {
  return getEmailConfigStatus().adminEmail;
}

export async function sendContactAcknowledgement({
  to,
  ...args
}: ContactAcknowledgementArgs): Promise<EmailDeliveryOutcome> {
  return deliverSafely("contact.acknowledgement", to, () => renderContactAcknowledgement(args));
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
