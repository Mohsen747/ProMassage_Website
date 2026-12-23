import { Link } from "@/i18n/navigation";
import type { MailboxFolder, ThreadSummary } from "@/modules/crm/types/mailbox";
import { EMPTY_FOLDER_TEXT, threadHref } from "@/modules/crm/constants/mailboxFolders";
import { formatListDate } from "@/modules/crm/utils/mailDate";

interface ThreadListProps {
  threads: ThreadSummary[];
  folder: MailboxFolder;
  selectedId?: string;
}

// Conversation rows for one folder. Unread rows are bold with a red dot.
export default function ThreadList({ threads, folder, selectedId }: ThreadListProps) {
  if (threads.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
        {EMPTY_FOLDER_TEXT[folder]}
      </div>
    );
  }

  return (
    <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
      {threads.map((thread) => {
        const selected = thread.id === selectedId;
        return (
          <li key={thread.id}>
            <Link
              href={threadHref(thread.id, folder)}
              aria-current={selected ? "true" : undefined}
              className={`flex gap-3 px-4 py-3 transition-colors ${
                selected ? "bg-brand-100" : thread.unread ? "bg-white hover:bg-stone-50" : "bg-stone-50/60 hover:bg-stone-100/70"
              }`}
            >
              <span className="mt-1.5 flex w-2.5 shrink-0 justify-center" aria-hidden="true">
                {thread.unread ? <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={`truncate text-sm ${thread.unread ? "font-bold text-stone-900" : "font-medium text-stone-700"}`}>
                    {thread.starred ? <span className="me-1 text-amber-500" aria-label="Important">★</span> : null}
                    {thread.name}
                    {thread.messageCount > 1 ? (
                      <span className="ms-1.5 text-xs font-normal text-stone-400">{thread.messageCount}</span>
                    ) : null}
                  </span>
                  <span className={`shrink-0 text-xs ${thread.unread ? "font-semibold text-stone-900" : "text-stone-400"}`}>
                    {formatListDate(thread.lastActivityAt)}
                  </span>
                </span>
                <span className={`mt-0.5 block truncate text-sm ${thread.unread ? "text-stone-800" : "text-stone-500"}`}>
                  {thread.hasDraft ? <span className="me-1 font-semibold text-red-700">Draft</span> : null}
                  {thread.snippet}
                </span>
                {thread.unread ? <span className="sr-only">Unread</span> : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
