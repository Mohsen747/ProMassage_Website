import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import ContactMessageStatusSelect from "@/modules/crm/components/admin/ContactMessageStatusSelect";
import ContactMessageReplyForm from "@/modules/crm/components/admin/ContactMessageReplyForm";

interface ContactMessageCardProps {
  message: ContactMessage;
}

const CLINIC_TIMEZONE = "America/Toronto";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: CLINIC_TIMEZONE,
});

const dateTimeFormat = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: CLINIC_TIMEZONE,
});

const linkClass = "break-all text-brand-forest hover:underline";

// One message in the /admin/messages inbox: sender, contact lines, status,
// the message, replies already sent from the panel, and a reply box.
export default function ContactMessageCard({ message }: ContactMessageCardProps) {
  const phone = message.phone.trim();

  return (
    <li className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-stone-900">{message.name}</p>
          <dl className="mt-1 space-y-0.5 text-sm text-stone-600">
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
        </div>
        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap text-xs text-stone-400">
            {dateFormat.format(message.createdAt)}
          </span>
          <ContactMessageStatusSelect id={message.id} status={message.status} />
        </div>
      </div>

      <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-stone-700">
        {message.message}
      </p>

      {message.replies.length > 0 ? (
        <ul className="mt-4 space-y-3" aria-label="Replies sent">
          {message.replies.map((reply) => (
            <li key={reply.id} className="rounded-lg border border-brand-200 bg-brand-100/50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                Reply sent · {dateTimeFormat.format(reply.sentAt)}
              </p>
              <p
                dir={reply.locale === "fa" ? "rtl" : "ltr"}
                className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-stone-700"
              >
                {reply.body}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      <ContactMessageReplyForm messageId={message.id} recipientEmail={message.email} />
    </li>
  );
}
