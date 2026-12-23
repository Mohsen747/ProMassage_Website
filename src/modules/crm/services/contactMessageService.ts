import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import type {
  ContactMessageFormInput,
  ContactMessageReplyInput,
} from "@/modules/crm/validators/contactMessageSchema";
import {
  ContactMessageNotFoundError,
  EmailNotConfiguredError,
  ReplyNotSentError,
} from "@/modules/crm/constants/errors";
import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as emailService from "@/modules/marketing/services/emailService";
import { contactReplyAddress } from "@/modules/marketing/server/email/emailConfig";
import { toEmailLocale } from "@/modules/marketing/types/email";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";
import { newReplyToken } from "@/modules/crm/utils/replyToken";

// Contact-message logic. The message is persisted first (the admin mailbox is
// the source of truth); then an acknowledgement goes to the sender in the page
// language and a notice goes to ADMIN_NOTIFICATION_EMAIL. Both emails are
// best-effort and never fail the submission. Every email the sender gets has
// this conversation's Reply-To, so their answer lands back in the thread.

export async function submitContactMessage(
  form: ContactMessageFormInput,
  locale = "en"
): Promise<ContactMessage> {
  const message = await contactMessageRepository.createContactMessage({
    name: form.name,
    email: form.email,
    phone: form.phone,
    message: form.message,
    replyToken: newReplyToken(),
  });

  await Promise.all([
    emailService.sendContactAcknowledgement({
      to: message.email,
      replyTo: contactReplyAddress(message.replyToken),
      name: message.name,
      locale: toEmailLocale(locale),
    }),
    emailService.sendContactAdminNotice({
      name: message.name,
      email: message.email,
      phone: message.phone,
      adminUrl: getLocalizedSiteUrl("/admin/messages", "en"),
    }),
  ]);

  return message;
}

export async function countNewContactMessages(): Promise<number> {
  return contactMessageRepository.countNew();
}

/**
 * Email an admin's reply to the sender, then record it and mark the message
 * responded. The email goes first and must succeed: a reply is stored only if
 * Resend accepted it, so the mailbox never claims a reply that was not sent.
 */
export async function replyToContactMessage(
  input: ContactMessageReplyInput,
  sentById: string
): Promise<ContactMessage> {
  const message = await contactMessageRepository.findContactMessageById(input.messageId);
  if (!message) throw new ContactMessageNotFoundError();
  if (!emailService.canSendEmail()) throw new EmailNotConfiguredError();

  // Conversations created by code from before the mailbox have no token yet.
  const replyToken =
    message.replyToken ??
    (await contactMessageRepository.setReplyTokenIfMissing(message.id, newReplyToken()));

  let providerEmailId: string;
  try {
    const sent = await emailService.sendContactReply({
      to: message.email,
      replyTo: contactReplyAddress(replyToken),
      name: message.name,
      locale: input.locale,
      replyText: input.body,
    });
    providerEmailId = sent.id;
  } catch {
    console.error("[crm] contact reply: email provider rejected the send");
    throw new ReplyNotSentError();
  }

  return contactMessageRepository.recordReply({
    contactMessageId: message.id,
    body: input.body,
    locale: input.locale,
    providerEmailId,
    sentById,
  });
}
