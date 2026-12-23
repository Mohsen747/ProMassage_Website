"use client";

import { Link } from "@/i18n/navigation";
import { useThreadActions } from "@/modules/crm/hooks/useThreadActions";

interface ThreadToolbarProps {
  messageId: string;
  folderHref: string;
  folderLabel: string;
  starred: boolean;
  trashed: boolean;
}

const buttonClass =
  "inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:opacity-60";

export default function ThreadToolbar({ messageId, folderHref, folderLabel, starred, trashed }: ThreadToolbarProps) {
  const { error, pending, setStarred, markUnread, setTrashed, deleteForever } = useThreadActions(messageId, folderHref);

  function onDeleteForever(): void {
    if (window.confirm("Delete this conversation forever? This cannot be undone.")) deleteForever();
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={folderHref} className={`${buttonClass} lg:hidden`}>
          <span aria-hidden="true" className="rtl:-scale-x-100">←</span> {folderLabel}
        </Link>
        {trashed ? (
          <>
            <button type="button" className={buttonClass} disabled={pending} onClick={() => setTrashed(false)}>
              Restore
            </button>
            <button
              type="button"
              className={`${buttonClass} border-red-200 text-red-700 hover:bg-red-50`}
              disabled={pending}
              onClick={onDeleteForever}
            >
              Delete forever
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={buttonClass}
              disabled={pending}
              aria-pressed={starred}
              onClick={() => setStarred(!starred)}
            >
              <span aria-hidden="true" className={starred ? "text-amber-500" : "text-stone-400"}>
                {starred ? "★" : "☆"}
              </span>
              {starred ? "Important" : "Mark important"}
            </button>
            <button type="button" className={buttonClass} disabled={pending} onClick={markUnread}>
              Mark unread
            </button>
            <button type="button" className={buttonClass} disabled={pending} onClick={() => setTrashed(true)}>
              Move to trash
            </button>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
