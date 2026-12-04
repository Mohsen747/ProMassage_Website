import type { ContactMessage, ContactMessageStatus } from "@/modules/crm/types/contactMessage";
import type { ContactMessageFormInput } from "@/modules/crm/validators/contactMessageSchema";
import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as emailService from "@/modules/marketing/services/emailService";
import { toEmailLocale } from "@/modules/marketing/types/email";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";

// Contact-message logic. The message is persisted first (the admin inbox is the
// source of truth); then an acknowledgement goes to the sender in the page
// language and a notice goes to ADMIN_NOTIFICATION_EMAIL. Both emails are
// best-effort and never fail the submission. The admin still replies manually
// from their own email.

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
      message: message.message,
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
