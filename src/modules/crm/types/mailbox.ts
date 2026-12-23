// Mailbox view types for /admin/messages (Gmail-like folders and threads).

export const MAILBOX_FOLDERS = ["inbox", "sent", "drafts", "starred", "trash"] as const;
export type MailboxFolder = (typeof MAILBOX_FOLDERS)[number];

/** One item in a conversation, in time order. */
export type ThreadEntry =
  | { kind: "original"; id: string; author: string; email: string; text: string; at: Date }
  | { kind: "sent"; id: string; text: string; locale: string; at: Date }
  | { kind: "received"; id: string; author: string; email: string; text: string; at: Date };

/** A row in a folder list. */
export interface ThreadSummary {
  id: string;
  name: string;
  email: string;
  snippet: string;
  lastActivityAt: Date;
  unread: boolean;
  starred: boolean;
  hasDraft: boolean;
  /** Original message + every sent and received reply. */
  messageCount: number;
}

export interface MailboxCounts {
  inboxUnread: number;
  drafts: number;
}
