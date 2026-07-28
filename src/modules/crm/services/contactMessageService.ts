import type { ContactMessage, ContactMessageStatus } from "@/modules/crm/types/contactMessage";
import type { ContactMessageFormInput } from "@/modules/crm/validators/contactMessageSchema";
import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";

// Contact-message logic. Purely a persisted inbox — no automated email is sent;
// the admin replies manually from their own email using the shown address/phone.

export async function submitContactMessage(
  form: ContactMessageFormInput
): Promise<ContactMessage> {
  return contactMessageRepository.createContactMessage({
    name: form.name,
    email: form.email,
    phone: form.phone,
    message: form.message,
  });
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
