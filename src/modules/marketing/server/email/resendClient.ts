import { Resend } from "resend";
import type {
  EmailContent,
  ReceivedEmail,
  ReceivedEmailEvent,
  SendEmailResult,
} from "@/modules/marketing/types/email";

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
  /** Hidden copy, e.g. the clinic inbox keeping a record of admin replies. */
  bcc?: string;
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
    ...(options.bcc ? { bcc: options.bcc } : {}),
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

/** Raw Svix headers Resend signs every webhook with. */
export interface WebhookSignatureHeaders {
  id: string;
  timestamp: string;
  signature: string;
}

/**
 * Verify a Resend webhook against its signing secret and return the event.
 * `payload` must be the raw request body text. Throws if the signature is
 * missing, wrong or too old.
 */
export function verifyWebhook(
  payload: string,
  headers: WebhookSignatureHeaders,
  webhookSecret: string
): ReceivedEmailEvent | { type: string } {
  const event = getClient().webhooks.verify({ payload, headers, webhookSecret });
  if (event.type !== "email.received") return { type: event.type };
  return {
    type: "email.received",
    emailId: event.data.email_id,
    to: event.data.to ?? [],
    receivedFor: "received_for" in event.data && Array.isArray(event.data.received_for)
      ? event.data.received_for
      : [],
  };
}

/** Full content of a received email (the webhook carries metadata only). */
export async function getReceivedEmail(emailId: string): Promise<ReceivedEmail> {
  const { data, error } = await getClient().emails.receiving.get(emailId);
  if (error) {
    throw new Error(`Resend receiving get failed: ${error.name} — ${error.message}`);
  }
  if (!data) throw new Error("Resend receiving get returned no data.");
  return {
    id: data.id,
    from: data.from,
    to: data.to ?? [],
    receivedFor: data.received_for ?? [],
    subject: data.subject ?? "",
    text: data.text,
    html: data.html,
    createdAt: new Date(data.created_at),
  };
}

/** Forward a received email unchanged (passthrough) to another inbox. */
export async function forwardReceivedEmail(emailId: string, to: string): Promise<SendEmailResult> {
  const { data, error } = await getClient().emails.receiving.forward(
    { emailId, to, from: getFrom() },
    { idempotencyKey: `forward-${emailId}` }
  );
  if (error) {
    throw new Error(`Resend forward failed: ${error.name} — ${error.message}`);
  }
  if (!data) throw new Error("Resend forward returned no data.");
  return { id: data.id };
}
