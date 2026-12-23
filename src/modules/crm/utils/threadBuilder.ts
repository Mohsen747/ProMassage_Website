import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import type { ThreadEntry, ThreadSummary } from "@/modules/crm/types/mailbox";
import { splitQuotedReply } from "@/modules/crm/utils/quotedText";

// Turns a stored conversation into the time-ordered thread and the folder-list
// row. Pure, so the mailbox rules are unit-testable without a database.

const SNIPPET_LENGTH = 120;

export function buildThread(message: ContactMessage): ThreadEntry[] {
  // A thread started by an email (not the contact form) has no form message.
  const startedByEmail = message.message.trim() === "" && message.inboundReplies.length > 0;
  const original: ThreadEntry[] = startedByEmail
    ? []
    : [
        {
          kind: "original",
          id: message.id,
          author: message.name,
          email: message.email,
          text: message.message,
          at: message.createdAt,
        },
      ];
  const entries: ThreadEntry[] = [
    ...original,
    ...message.replies.map(
      (reply): ThreadEntry => ({ kind: "sent", id: reply.id, text: reply.body, locale: reply.locale, at: reply.sentAt })
    ),
    ...message.inboundReplies.map(
      (inbound): ThreadEntry => ({
        kind: "received",
        id: inbound.id,
        author: inbound.fromName ?? message.name,
        email: inbound.fromEmail,
        text: inbound.text,
        at: inbound.receivedAt,
      })
    ),
  ];
  return entries.sort((a, b) => a.at.getTime() - b.at.getTime());
}

function snippetOf(entry: ThreadEntry): string {
  const text = entry.kind === "received" ? splitQuotedReply(entry.text).body : entry.text;
  const flat = text.replace(/\s+/g, " ").trim();
  const prefix = entry.kind === "sent" ? "You: " : "";
  return prefix + (flat.length > SNIPPET_LENGTH ? `${flat.slice(0, SNIPPET_LENGTH - 1)}…` : flat);
}

export function summarizeThread(message: ContactMessage): ThreadSummary {
  const thread = buildThread(message);
  const latest = thread[thread.length - 1];
  return {
    id: message.id,
    name: message.name,
    email: message.email,
    snippet: snippetOf(latest),
    lastActivityAt: latest.at,
    unread: message.status === "new",
    starred: message.starredAt !== null,
    hasDraft: message.draft !== null,
    messageCount: thread.length,
  };
}

/** Newest activity first, like a mail client. */
export function sortByLastActivity(summaries: ThreadSummary[]): ThreadSummary[] {
  return [...summaries].sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
}
