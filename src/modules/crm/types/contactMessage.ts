export type ContactMessageStatus = "new" | "read" | "responded";

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: Date;
}
