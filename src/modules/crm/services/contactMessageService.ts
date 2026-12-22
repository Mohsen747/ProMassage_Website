import type { ContactMessage, ContactMessageStatus } from "@/modules/crm/types/contactMessage";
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
import { toEmailLocale } from "@/modules/marketing/types/email";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";

// Contact-message logic. The message is persisted first (the admin inbox is the
// source of truth); then an acknowledgement goes to the sender in the page
// language and a notice goes to ADMIN_NOTIFICATION_EMAIL. Both emails are
// best-effort and never fail the submission. The admin replies from
// /admin/messages (`replyToContactMessage`); Reply-To is the clinic inbox.

export async function submitContactMessage(
  form: ContactMessageFormInput,
  locale = "en"
): Promise<ContactMessage> {
  const message = await contactMessageRepository.createContactMessage({
    name: form.name,
    email: form.email,
    phone: form.phone,
    message: form.message,
  });

  await Promise.all([
    emailService.sendContactAcknowledgement({
      to: message.email,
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

export async function listContactMessages(): Promise<ContactMessage[]> {
  return contactMessageRepository.findAllContactMessages();
}

export async function setContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<ContactMessage> {
  return contactMessageRepository.updateContactMessageStatus(id, status);
}

export async function countNewContactMessages(): Promise<number> {
  return contactMessageRepository.countNew();
}

/**
 * Email an admin's reply to the sender, then record it and mark the message
 * responded. The email goes first and must succeed: a reply is stored only if
 * Resend accepted it, so the inbox never claims a reply that was not sent.
 */
export async function replyToContactMessage(
  input: ContactMessageReplyInput,
  sentById: string
): Promise<ContactMessage> {
  const message = await contactMessageRepository.findContactMessageById(input.messageId);
  if (!message) throw new ContactMessageNotFoundError();
  if (!emailService.canSendEmail()) throw new EmailNotConfiguredError();

  let providerEmailId: string;
  try {
    const sent = await emailService.sendContactReply({
      to: message.email,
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
