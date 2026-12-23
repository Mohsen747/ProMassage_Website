import type { ThreadEntry } from "@/modules/crm/types/mailbox";
import { splitQuotedReply } from "@/modules/crm/utils/quotedText";
import { formatThreadDate } from "@/modules/crm/utils/mailDate";

interface ThreadEntryCardProps {
  entry: ThreadEntry;
}

const ENTRY_STYLE: Record<ThreadEntry["kind"], string> = {
  original: "border-stone-200 bg-white",
  received: "border-stone-200 bg-white",
  sent: "border-brand-200 bg-brand-100/50 sm:ms-8",
};

// One message in a conversation. Customer email replies show what they wrote;
// the history their mail app quoted is folded away under "Show quoted text".
export default function ThreadEntryCard({ entry }: ThreadEntryCardProps) {
  const isSent = entry.kind === "sent";
  const { body, quoted } = entry.kind === "received" ? splitQuotedReply(entry.text) : { body: entry.text, quoted: "" };
  const label =
    entry.kind === "original" ? "Contact form" : entry.kind === "received" ? "Email reply" : "You replied";

  return (
    <li className={`rounded-xl border p-4 shadow-sm sm:p-5 ${ENTRY_STYLE[entry.kind]}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm">
          <span className="font-semibold text-stone-900">{isSent ? "ProMassage" : entry.author}</span>
          {!isSent ? <span className="ms-1.5 break-all text-stone-500">&lt;{entry.email}&gt;</span> : null}
        </p>
        <p className="text-xs text-stone-500">
          <span className="font-semibold uppercase tracking-wider text-brand-700">{label}</span>
          <span aria-hidden="true"> · </span>
          <time dateTime={entry.at.toISOString()}>{formatThreadDate(entry.at)}</time>
        </p>
      </div>
      <p
        dir={entry.kind === "sent" && entry.locale === "fa" ? "rtl" : "auto"}
        className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800"
      >
        {body || "(no text)"}
      </p>
      {quoted ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-stone-500 hover:text-stone-800">
            Show quoted text
          </summary>
          <p className="mt-2 whitespace-pre-wrap break-words border-s-2 border-stone-200 ps-3 text-xs leading-relaxed text-stone-500">
            {quoted}
          </p>
        </details>
      ) : null}
    </li>
  );
}
