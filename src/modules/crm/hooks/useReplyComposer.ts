"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { replyToContactMessageAction } from "@/modules/crm/server/actions/contactActions";
import { discardDraftAction, saveDraftAction } from "@/modules/crm/server/actions/mailboxActions";

// Reply box state for one conversation: starts from the saved draft, autosaves
// the draft a moment after typing stops, and sends through the server action.
// On success the page refreshes so the sent reply, status, Sent folder and
// badge all come from the server.

export type ReplyLocale = "en" | "fr" | "fa";
export type DraftState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 1500;

interface InitialDraft {
  body: string;
  locale: ReplyLocale;
}

export function useReplyComposer(messageId: string, initial: InitialDraft) {
  const router = useRouter();
  const [body, setBody] = useState(initial.body);
  const [locale, setLocale] = useState<ReplyLocale>(initial.locale);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [draftState, setDraftState] = useState<DraftState>(initial.body ? "saved" : "idle");
  const [pending, startTransition] = useTransition();
  const lastSaved = useRef(`${initial.locale}|${initial.body}`);
  const sending = useRef(false);

  useEffect(() => {
    const key = `${locale}|${body}`;
    if (key === lastSaved.current || sending.current) return;
    const timer = window.setTimeout(async () => {
      setDraftState("saving");
      const result = await saveDraftAction({ messageId, body, locale });
      if (sending.current) return;
      lastSaved.current = key;
      setDraftState(result.ok ? (body.trim() ? "saved" : "idle") : "error");
    }, AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [body, locale, messageId]);

  function submit(): void {
    setError(null);
    setSent(false);
    if (body.trim() === "") {
      setError("Write a reply first.");
      return;
    }
    sending.current = true;
    startTransition(async () => {
      const result = await replyToContactMessageAction({ messageId, body, locale });
      sending.current = false;
      if (!result.ok) {
        setError(result.fieldErrors?.body?.[0] ?? result.error);
        return;
      }
      lastSaved.current = `${locale}|`;
      setBody("");
      setDraftState("idle");
      setSent(true);
      router.refresh();
    });
  }

  function discard(): void {
    lastSaved.current = `${locale}|`;
    setBody("");
    setDraftState("idle");
    startTransition(async () => {
      await discardDraftAction(messageId);
      router.refresh();
    });
  }

  return { body, setBody, locale, setLocale, error, sent, pending, draftState, submit, discard };
}
