export type ContactMessageStatus = "new" | "read" | "responded";

/** One email reply an admin sent from /admin/messages. */
export interface ContactMessageReply {
  id: string;
  body: string;
  locale: string;
  sentAt: Date;
}

/** A customer's email reply received through the inbound webhook. */
export interface ContactMessageInbound {
  id: string;
  fromEmail: string;
  fromName: string | null;
  subject: string;
  text: string;
  receivedAt: Date;
}

export interface ContactMessageDraft {
  body: string;
  locale: string;
  updatedAt: Date;
}

/**
 * One contact conversation. `status` is the read state ("new" = unread) and is
 * shared with code deployed before the mailbox, which reads the same column.
 */
export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: Date;
  replyToken: string | null;
  starredAt: Date | null;
  trashedAt: Date | null;
  /** Oldest first. */
  replies: ContactMessageReply[];
  /** Oldest first. */
  inboundReplies: ContactMessageInbound[];
  draft: ContactMessageDraft | null;
}
