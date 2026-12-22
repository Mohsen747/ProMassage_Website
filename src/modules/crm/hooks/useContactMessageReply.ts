"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { replyToContactMessageAction } from "@/modules/crm/server/actions/contactActions";

// Client state for one reply box on /admin/messages. On success the text is
// cleared and the page is refreshed so the sent reply, the "Responded" status
// and the sidebar badge all come from the server.

export type ReplyLocale = "en" | "fr" | "fa";

export function useContactMessageReply(messageId: string) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [locale, setLocale] = useState<ReplyLocale>("en");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(): void {
    setError(null);
    setSent(false);
    if (body.trim() === "") {
      setError("Write a reply first.");
      return;
    }
    startTransition(async () => {
      const result = await replyToContactMessageAction({ messageId, body, locale });
      if (!result.ok) {
        setError(result.fieldErrors?.body?.[0] ?? result.error);
        return;
      }
      setBody("");
      setSent(true);
      router.refresh();
    });
  }

  return { body, setBody, locale, setLocale, error, sent, pending, submit };
}
