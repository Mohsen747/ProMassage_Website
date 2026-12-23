import * as emailService from "@/modules/marketing/services/emailService";
import {
  getInboundReplyDomain,
  getWebhookSecret,
} from "@/modules/marketing/server/email/emailConfig";
import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as mailboxRepository from "@/modules/crm/repositories/mailboxRepository";
import { findReplyToken, parseMailbox } from "@/modules/crm/utils/inboundAddress";
import { htmlToPlainText } from "@/modules/crm/utils/quotedText";
import { newReplyToken } from "@/modules/crm/utils/replyToken";

// Resend inbound webhook → customer reply in the admin mailbox.
//
//   1. Verify the Svix signature on the RAW body (nothing is trusted before).
//   2. Ignore every event except email.received; skip ids already stored.
//   3. Fetch the full email (the webhook carries metadata only).
//   4. Attach it to its conversation: reply+<token>@INBOUND_REPLY_DOMAIN first,
//      then the sender's latest conversation, else start a new one.
//   5. Forward an untouched copy to the clinic inbox (best-effort).
//
// The HTTP status tells Resend whether to retry: 2xx done, 4xx never retry
// (bad signature), 5xx retry later. Logs never carry addresses or content.

const MAX_TEXT_LENGTH = 20_000;

export interface InboundSignature {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
}

export type InboundOutcome =
  | "stored"
  | "new_thread"
  | "duplicate"
  | "ignored_event"
  | "not_configured"
  | "bad_request"
  | "invalid_signature"
  | "failed";

export const INBOUND_HTTP_STATUS: Record<InboundOutcome, number> = {
  stored: 200,
  new_thread: 200,
  duplicate: 200,
  ignored_event: 200,
  not_configured: 503,
  bad_request: 400,
  invalid_signature: 401,
  failed: 500,
};

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function handleInboundWebhook(
  payload: string,
  signature: InboundSignature
): Promise<InboundOutcome> {
  const secret = getWebhookSecret();
  const domain = getInboundReplyDomain();
  if (!secret || !domain) return "not_configured";
  if (!signature.id || !signature.timestamp || !signature.signature) return "bad_request";

  let event: ReturnType<typeof emailService.verifyInboundWebhook>;
  try {
    event = emailService.verifyInboundWebhook(
      payload,
      { id: signature.id, timestamp: signature.timestamp, signature: signature.signature },
      secret
    );
  } catch {
    return "invalid_signature";
  }
  if (!("emailId" in event)) return "ignored_event";

  try {
    if (await mailboxRepository.inboundExists(event.emailId)) return "duplicate";

    const email = await emailService.fetchReceivedEmail(event.emailId);
    const sender = parseMailbox(email.from);
    const text = (email.text?.trim() || htmlToPlainText(email.html ?? "")).slice(0, MAX_TEXT_LENGTH);
    const inbound = {
      providerEmailId: email.id,
      fromEmail: sender.email,
      fromName: sender.name,
      subject: email.subject.slice(0, 300),
      text,
      receivedAt: email.createdAt,
    };

    const token = findReplyToken([...event.receivedFor, ...email.receivedFor, ...email.to], domain);
    const thread =
      (token ? await contactMessageRepository.findContactMessageByReplyToken(token) : null) ??
      (await contactMessageRepository.findLatestBySenderEmail(sender.email));

    let outcome: InboundOutcome;
    if (thread) {
      await mailboxRepository.addInboundReply({ contactMessageId: thread.id, ...inbound });
      outcome = "stored";
    } else {
      await mailboxRepository.createThreadFromInbound({
        name: sender.name ?? sender.email,
        email: sender.email,
        replyToken: newReplyToken(),
        inbound,
      });
      outcome = "new_thread";
    }

    await emailService.forwardReceivedEmailCopy(email.id);
    return outcome;
  } catch (error) {
    // A concurrent retry stored the same email first.
    if (isUniqueViolation(error)) return "duplicate";
    console.error(`[crm] inbound email: processing failed (${error instanceof Error ? error.name : "UnknownError"})`);
    return "failed";
  }
}
