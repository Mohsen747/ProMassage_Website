"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import type { ActionResult } from "@/shared/actions/actionResult";
import {
  deleteThreadForeverAction,
  setThreadStarredAction,
  setThreadTrashedAction,
  setThreadUnreadAction,
} from "@/modules/crm/server/actions/mailboxActions";

// Toolbar actions for one conversation. After a change the page is refreshed
// (or left, for unread/trash/delete) so folder lists and the badge update.

export function useThreadActions(messageId: string, folderHref: string) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult<null>>, leaveThread: boolean): void {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (leaveThread) router.push(folderHref);
      router.refresh();
    });
  }

  return {
    error,
    pending,
    setStarred: (value: boolean) => run(() => setThreadStarredAction({ messageId, value }), false),
    markUnread: () => run(() => setThreadUnreadAction({ messageId, value: true }), true),
    setTrashed: (value: boolean) => run(() => setThreadTrashedAction({ messageId, value }), true),
    deleteForever: () => run(() => deleteThreadForeverAction(messageId), true),
  };
}
