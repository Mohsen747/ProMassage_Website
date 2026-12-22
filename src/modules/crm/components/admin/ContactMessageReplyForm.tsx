"use client";

import { useId } from "react";
import { useContactMessageReply, type ReplyLocale } from "@/modules/crm/hooks/useContactMessageReply";

interface ContactMessageReplyFormProps {
  messageId: string;
  recipientEmail: string;
}

const LANGUAGE_OPTIONS: Array<{ value: ReplyLocale; label: string }> = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "fa", label: "فارسی" },
];

// Reply box under one contact message. Sends through the server action; the
// language only sets the email's greeting and footer, the body is sent as typed.
export default function ContactMessageReplyForm({
  messageId,
  recipientEmail,
}: ContactMessageReplyFormProps) {
  const fieldId = useId();
  const { body, setBody, locale, setLocale, error, sent, pending, submit } =
    useContactMessageReply(messageId);

  function onSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit();
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3 border-t border-stone-100 pt-4">
      <label htmlFor={`${fieldId}-body`} className="block text-sm font-medium text-stone-700">
        Reply by email to <span className="break-all text-stone-900">{recipientEmail}</span>
      </label>
      <textarea
        id={`${fieldId}-body`}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={4}
        maxLength={5000}
        dir={locale === "fa" ? "rtl" : "ltr"}
        disabled={pending}
        className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-stone-600">
          Email language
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
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-brand-forest px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {pending ? "Sending…" : "Send reply"}
        </button>
      </div>
      <p aria-live="polite" className="text-sm">
        {error ? <span className="text-red-700">{error}</span> : null}
        {sent && !error ? <span className="text-brand-700">Reply sent.</span> : null}
      </p>
    </form>
  );
}
