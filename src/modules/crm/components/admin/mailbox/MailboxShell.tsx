import type { ReactNode } from "react";
import type { MailboxCounts, MailboxFolder, ThreadSummary } from "@/modules/crm/types/mailbox";
import MailboxFolderTabs from "@/modules/crm/components/admin/mailbox/MailboxFolderTabs";
import ThreadList from "@/modules/crm/components/admin/mailbox/ThreadList";

interface MailboxShellProps {
  folder: MailboxFolder;
  counts: MailboxCounts;
  threads: ThreadSummary[];
  selectedId?: string;
  /** The open conversation; omitted on the folder page. */
  children?: ReactNode;
}

// Page frame for /admin/messages: heading, folder tabs, and a two-pane layout
// on large screens (list | conversation). On phones only one pane shows: the
// list on the folder page, the conversation on a thread page.
export default function MailboxShell({ folder, counts, threads, selectedId, children }: MailboxShellProps) {
  const threadOpen = children !== undefined;

  return (
    <div className="space-y-6">
      <header className={threadOpen ? "hidden lg:block" : undefined}>
        <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Messages</h1>
        <p className="mt-2 text-stone-600">
          Contact form messages and email replies, one conversation per person. Opening a
          conversation marks it read; replies are emailed to the sender and their answers come
          back here.
        </p>
      </header>

      <div className={threadOpen ? "hidden lg:block" : undefined}>
        <MailboxFolderTabs active={folder} counts={counts} />
      </div>

      <div className={threadOpen ? "lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-6" : undefined}>
        <div className={threadOpen ? "hidden lg:block" : undefined}>
          <ThreadList threads={threads} folder={folder} selectedId={selectedId} />
        </div>
        {threadOpen ? <div className="min-w-0">{children}</div> : null}
      </div>
    </div>
  );
}
