// Email configuration read from the environment. Nothing here throws: a missing
// value means "email is not configured", which callers treat as a skip, never
// as a failure of the user's action.
//
//   RESEND_API_KEY            Resend API key (transport)
//   EMAIL_FROM                verified sender, e.g. "ProMassage <no-reply@…>"
//   ADMIN_NOTIFICATION_EMAIL  inbox that receives staff notifications

/** Reply-To on admin replies to contact messages: the clinic's own inbox. */
export const CONTACT_REPLY_TO_EMAIL = "promassageac@gmail.com";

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
