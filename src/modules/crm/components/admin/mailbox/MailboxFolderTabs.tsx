import { Link } from "@/i18n/navigation";
import type { MailboxCounts, MailboxFolder } from "@/modules/crm/types/mailbox";
import { MAILBOX_FOLDERS } from "@/modules/crm/types/mailbox";
import { FOLDER_LABELS, folderHref } from "@/modules/crm/constants/mailboxFolders";

interface MailboxFolderTabsProps {
  active: MailboxFolder;
  counts: MailboxCounts;
}

// Folder switcher. A horizontal, scrollable row so it fits a phone screen.
export default function MailboxFolderTabs({ active, counts }: MailboxFolderTabsProps) {
  const countFor = (folder: MailboxFolder): number =>
    folder === "inbox" ? counts.inboxUnread : folder === "drafts" ? counts.drafts : 0;

  return (
    <nav aria-label="Mail folders" className="-mx-1 overflow-x-auto">
      <ul className="flex min-w-max gap-1 px-1 pb-1">
        {MAILBOX_FOLDERS.map((folder) => {
          const isActive = folder === active;
          const count = countFor(folder);
          return (
            <li key={folder}>
              <Link
                href={folderHref(folder)}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-forest text-white"
                    : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50 hover:text-stone-900"
                }`}
              >
                {FOLDER_LABELS[folder]}
                {count > 0 ? (
                  <span
                    className={`inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                      folder === "inbox" ? "bg-red-600 text-white" : isActive ? "bg-white/25 text-white" : "bg-stone-200 text-stone-700"
                    }`}
                  >
                    {count}
                    <span className="sr-only">{folder === "inbox" ? " unread" : " drafts"}</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
