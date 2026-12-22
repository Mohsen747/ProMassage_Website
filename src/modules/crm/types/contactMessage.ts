export type ContactMessageStatus = "new" | "read" | "responded";

/** One email reply an admin sent from /admin/messages. */
export interface ContactMessageReply {
  id: string;
  body: string;
  locale: string;
  sentAt: Date;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: Date;
  /** Oldest first. Empty for a message nobody has replied to from the panel. */
  replies: ContactMessageReply[];
}
