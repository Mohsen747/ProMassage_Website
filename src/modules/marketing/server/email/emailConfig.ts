// Email configuration read from the environment. Nothing here throws: a missing
// value means "email is not configured", which callers treat as a skip, never
// as a failure of the user's action.
//
//   RESEND_API_KEY            Resend API key (transport)
//   EMAIL_FROM                verified sender, e.g. "ProMassage <no-reply@…>"
//   ADMIN_NOTIFICATION_EMAIL  inbox that receives staff notifications

/**
 * The clinic's own inbox. Gets a BCC of every admin reply and a forwarded copy
 * of every customer reply, and is the Reply-To fallback while inbound email
 * (INBOUND_REPLY_DOMAIN) is not set up.
 */
export const CONTACT_REPLY_TO_EMAIL = "promassageac@gmail.com";

//   INBOUND_REPLY_DOMAIN      receiving subdomain, e.g. reply.promassages.ca
//   RESEND_WEBHOOK_SECRET     signing secret of the email.received webhook

/** Receiving subdomain (lowercase), or null while inbound email is off. */
export function getInboundReplyDomain(): string | null {
  const domain = readTrimmed("INBOUND_REPLY_DOMAIN").toLowerCase();
  return domain || null;
}

export function getWebhookSecret(): string | null {
  return readTrimmed("RESEND_WEBHOOK_SECRET") || null;
}

/** Reply-To for one conversation: its inbound address, else the clinic inbox. */
export function contactReplyAddress(replyToken: string | null): string {
  const domain = getInboundReplyDomain();
  return domain && replyToken ? `reply+${replyToken}@${domain}` : CONTACT_REPLY_TO_EMAIL;
}

export interface EmailConfigStatus {
  /** True when both the API key and the sender are set. */
  canSend: boolean;
  /** Staff inbox, or null when unset (admin notices are then skipped). */
  adminEmail: string | null;
}

function readTrimmed(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const adminEmail = readTrimmed("ADMIN_NOTIFICATION_EMAIL");
  return {
    canSend: readTrimmed("RESEND_API_KEY") !== "" && readTrimmed("EMAIL_FROM") !== "",
    adminEmail: adminEmail || null,
  };
}
