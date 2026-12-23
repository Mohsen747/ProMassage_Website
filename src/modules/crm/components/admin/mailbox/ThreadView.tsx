import type { ThreadView as ThreadViewData } from "@/modules/crm/services/mailboxService";
import type { MailboxFolder } from "@/modules/crm/types/mailbox";
import { FOLDER_LABELS, folderHref } from "@/modules/crm/constants/mailboxFolders";
import ThreadToolbar from "@/modules/crm/components/admin/mailbox/ThreadToolbar";
import ThreadEntryCard from "@/modules/crm/components/admin/mailbox/ThreadEntryCard";
import ReplyComposer from "@/modules/crm/components/admin/mailbox/ReplyComposer";
import MarkThreadRead from "@/modules/crm/components/admin/mailbox/MarkThreadRead";
import type { ReplyLocale } from "@/modules/crm/hooks/useReplyComposer";

interface ThreadViewProps {
  thread: ThreadViewData;
  folder: MailboxFolder;
}

const linkClass = "break-all text-brand-forest hover:underline";

function toReplyLocale(value: string | undefined): ReplyLocale {
  return value === "fr" || value === "fa" ? value : "en";
}

// A whole conversation: contact details, toolbar, every message in time order,
// and the reply box (hidden in the trash).
export default function ThreadView({ thread, folder }: ThreadViewProps) {
  const { message, entries } = thread;
  const phone = message.phone.trim();
  const trashed = message.trashedAt !== null;

  return (
    <article className="space-y-4" aria-labelledby="thread-heading">
      <MarkThreadRead messageId={message.id} unread={message.status === "new"} />
      <ThreadToolbar
        messageId={message.id}
        folderHref={folderHref(folder)}
        folderLabel={FOLDER_LABELS[folder]}
        starred={message.starredAt !== null}
        trashed={trashed}
      />

      <header className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 id="thread-heading" className="font-serif text-2xl text-stone-900">
          {message.name}
        </h2>
        <dl className="mt-2 space-y-0.5 text-sm text-stone-600">
          <div className="flex gap-1.5">
            <dt className="font-medium text-stone-500">Email:</dt>
            <dd className="min-w-0">
              <a href={`mailto:${message.email}`} className={linkClass}>
                {message.email}
              </a>
            </dd>
          </div>
          {phone ? (
            <div className="flex gap-1.5">
              <dt className="font-medium text-stone-500">Phone:</dt>
              <dd>
                <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
                  {phone}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      </header>

      <ol className="space-y-3" aria-label="Messages in this conversation">
        {entries.map((entry) => (
          <ThreadEntryCard key={`${entry.kind}-${entry.id}`} entry={entry} />
        ))}
      </ol>

      {trashed ? (
        <p className="rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
          This conversation is in the trash. Restore it to reply.
        </p>
      ) : (
        <ReplyComposer
          key={message.id}
          messageId={message.id}
          recipientEmail={message.email}
          initialBody={message.draft?.body ?? ""}
          initialLocale={toReplyLocale(message.draft?.locale)}
        />
      )}
    </article>
  );
}
