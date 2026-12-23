"use client";

import { useId } from "react";
import { useReplyComposer, type DraftState, type ReplyLocale } from "@/modules/crm/hooks/useReplyComposer";

interface ReplyComposerProps {
  messageId: string;
  recipientEmail: string;
  initialBody: string;
  initialLocale: ReplyLocale;
}

const LANGUAGE_OPTIONS: Array<{ value: ReplyLocale; label: string }> = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "fa", label: "فارسی" },
];

const DRAFT_LABEL: Record<DraftState, string> = {
  idle: "",
  saving: "Saving draft…",
  saved: "Draft saved",
  error: "Draft not saved",
};

// Reply box at the bottom of a conversation. The language sets the email's
// greeting and footer; the text is sent as typed. Answers come back into this
// conversation (and a copy goes to the clinic inbox).
export default function ReplyComposer({ messageId, recipientEmail, initialBody, initialLocale }: ReplyComposerProps) {
  const fieldId = useId();
  const { body, setBody, locale, setLocale, error, sent, pending, draftState, submit, discard } = useReplyComposer(
    messageId,
    { body: initialBody, locale: initialLocale }
  );

  function onSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <label htmlFor={`${fieldId}-body`} className="block text-sm font-medium text-stone-700">
        Reply to <span className="break-all text-stone-900">{recipientEmail}</span>
      </label>
      <textarea
        id={`${fieldId}-body`}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={5}
        maxLength={5000}
        dir={locale === "fa" ? "rtl" : "ltr"}
        disabled={pending}
        className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Language
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value as ReplyLocale)}
              disabled={pending}
              className="rounded-md border border-stone-300 bg-white px-2 py-1 text-sm text-stone-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <span aria-live="polite" className={`text-xs ${draftState === "error" ? "text-red-700" : "text-stone-500"}`}>
            {DRAFT_LABEL[draftState]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {body ? (
            <button
              type="button"
              onClick={discard}
              disabled={pending}
              className="rounded-md px-3 py-2 text-sm font-medium text-stone-500 transition-colors hover:bg-stone-50 hover:text-stone-900 disabled:opacity-60"
            >
              Discard
            </button>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-brand-forest px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {pending ? "Sending…" : "Send reply"}
          </button>
        </div>
      </div>
      <p aria-live="polite" className="text-sm">
        {error ? <span className="text-red-700">{error}</span> : null}
        {sent && !error ? <span className="text-brand-700">Reply sent.</span> : null}
      </p>
    </form>
  );
}
