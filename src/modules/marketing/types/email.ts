// Domain types for the Marketing module, independent of any email provider.
// A template renders an `EmailContent`; the transport delivers it to a recipient.

export interface SendEmailResult {
  id: string;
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
