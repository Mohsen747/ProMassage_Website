import { Resend } from "resend";
import type { EmailContent, SendEmailResult } from "@/modules/marketing/types/email";

// Transactional email transport (Resend). Nothing outside this file imports the
// Resend SDK, so swapping providers stays contained here — the same boundary the
// academy module draws around Square in `server/payments/`. The client is
// created lazily so importing this module never requires the API key at build
// time — only actually sending does. `EMAIL_FROM` is the verified sender
// (e.g. onboarding@resend.dev in dev).

let client: Resend | null = null;

function getClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set — cannot send email.");
  }
  client ??= new Resend(apiKey);
  return client;
}

function getFrom(): string {
  const from = process.env.EMAIL_FROM;
  if (!from) {
    throw new Error("EMAIL_FROM is not set — cannot send email.");
  }
  return from;
}

export interface SendEmailOptions {
  /** Where the recipient's "Reply" goes, when it should not be EMAIL_FROM. */
  replyTo?: string;
}

/** Deliver an already-rendered email to one recipient. */
export async function sendEmail(
  to: string,
  content: EmailContent,
  options: SendEmailOptions = {}
): Promise<SendEmailResult> {
  const { data, error } = await getClient().emails.send({
    from: getFrom(),
    to,
    subject: content.subject,
    html: content.html,
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
  });

  if (error) {
    // Surface Resend's error so callers/tests can see exactly what failed.
    throw new Error(`Resend send failed: ${error.name} — ${error.message}`);
  }
  if (!data) {
    throw new Error("Resend send returned no data.");
  }
  return { id: data.id };
}
