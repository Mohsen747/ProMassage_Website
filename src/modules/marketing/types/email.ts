// Domain types for the Marketing module, independent of any email provider.
// A template renders an `EmailContent`; the transport delivers it to a recipient.

export interface SendEmailResult {
  id: string;
}

/** A received email, fetched after the inbound webhook (provider-independent). */
export interface ReceivedEmail {
  id: string;
  /** Raw From header, e.g. "Ada Lovelace <ada@example.test>". */
  from: string;
  to: string[];
  /** Addresses on our receiving domain this copy was delivered for. */
  receivedFor: string[];
  subject: string;
  text: string | null;
  html: string | null;
  createdAt: Date;
}

/** The only webhook event the mailbox acts on, already signature-checked. */
export interface ReceivedEmailEvent {
  type: "email.received";
  emailId: string;
  to: string[];
  receivedFor: string[];
}

/** A rendered email — subject + body, with no recipient or provider detail. */
export interface EmailContent {
  subject: string;
  html: string;
}

export interface PasswordResetEmailArgs {
  to: string;
  firstName: string;
  resetUrl: string;
}

/** Languages an email can be written in — the site's locales. */
export type EmailLocale = "en" | "fr" | "fa";

const EMAIL_LOCALES: readonly EmailLocale[] = ["en", "fr", "fa"];

/** Narrow a stored/requested locale; anything unknown falls back to English. */
export function toEmailLocale(value: string | null | undefined): EmailLocale {
  return EMAIL_LOCALES.find((locale) => locale === value) ?? "en";
}

/**
 * What happened to one notification. Delivery is best-effort: the user's action
 * (booking, enrolling, sending a message) has already succeeded either way.
 */
export type EmailDeliveryOutcome =
  | "sent"
  | "skipped_not_configured"
  | "skipped_no_recipient"
  | "failed";

export interface ContactAcknowledgementArgs {
  to: string;
  /** Optional Reply-To so a reply to the acknowledgement joins the thread. */
  replyTo?: string;
  name: string;
  locale: EmailLocale;
}

/** An admin's reply to a contact message, written in the admin panel. */
export interface ContactReplyArgs {
  to: string;
  /** Reply-To for this conversation (its inbound address, or the clinic inbox). */
  replyTo: string;
  name: string;
  locale: EmailLocale;
  /**
   * Plain text typed by the admin; escaped when rendered. Never the sender's
   * original message, which is not quoted back (see emailPrivacy.test.ts).
   */
  replyText: string;
}

/**
 * Staff notice for a contact message. Deliberately has no `message` field: the
 * free text can hold anything (including health details), and email is not a
 * safe place for it. Staff read it in the admin panel after signing in.
 */
export interface ContactAdminNoticeArgs {
  name: string;
  email: string;
  phone: string;
  adminUrl: string;
}

/** Facts about one appointment shared by every booking email. */
export interface BookingEmailDetails {
  clientFirstName: string;
  clientLastName: string;
  serviceName: string;
  practitionerName: string;
  startsAt: Date;
  timezone: string;
  locationName: string;
  locationAddress: string;
  priceCents: number;
  currency: string;
  confirmationCode: string;
}

export interface BookingConfirmationArgs {
  to: string;
  locale: EmailLocale;
  details: BookingEmailDetails;
  confirmationUrl: string;
  cancelUrl: string;
  cancelCutoffHours: number;
}

/**
 * Therapist alert for a new booking. Deliberately carries no client notes and
 * no client contact details: notes are free text a client may fill with health
 * information. `adminUrl` opens that day's booking sheet, where notes are shown
 * after sign-in.
 */
export interface TherapistBookingAlertArgs {
  to: string;
  details: BookingEmailDetails;
  adminUrl: string;
}

export interface BookingCancellationArgs {
  to: string;
  locale: EmailLocale;
  details: BookingEmailDetails;
  bookUrl: string;
}

export interface TherapistCancellationArgs {
  to: string;
  details: BookingEmailDetails;
}

export interface EnrollmentConfirmationArgs {
  to: string;
  locale: EmailLocale;
  firstName: string;
  courseName: string;
  accountUrl: string;
}
