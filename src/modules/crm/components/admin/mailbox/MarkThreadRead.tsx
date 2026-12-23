"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { markThreadReadAction } from "@/modules/crm/server/actions/mailboxActions";

interface MarkThreadReadProps {
  messageId: string;
  unread: boolean;
}

// Opening an unread conversation marks it read, then refreshes so the list row
// and the sidebar badge update. Runs from the browser (not during the server
// render) so the layout's badge is recomputed after the change.
export default function MarkThreadRead({ messageId, unread }: MarkThreadReadProps) {
  const router = useRouter();
  const done = useRef<string | null>(null);

  useEffect(() => {
    if (!unread || done.current === messageId) return;
    done.current = messageId;
    void markThreadReadAction(messageId).then((result) => {
      if (result.ok) router.refresh();
    });
  }, [messageId, unread, router]);

  return null;
}
