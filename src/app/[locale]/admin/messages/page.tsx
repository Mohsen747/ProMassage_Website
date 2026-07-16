import type { Metadata } from "next";
import { requireRole } from "@/shared/auth/session";
import * as contactMessageService from "@/shared/contact/contactMessageService";
import ContactMessageStatusSelect from "@/modules/education/components/admin/ContactMessageStatusSelect";
import { formatDate } from "@/modules/education/components/account/statusMeta";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Messages · Admin" };

export default async function AdminMessagesPage() {
  await requireRole("admin");
  const messages = await contactMessageService.listContactMessages();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Messages</h1>
        <p className="mt-2 text-stone-600">
          {messages.length} contact messages. Reply manually from your own email using the
          address or phone shown.
        </p>
      </header>

      {messages.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          No messages yet.
        </div>
      ) : (
        <ul className="space-y-4">
          {messages.map((message) => (
            <li
              key={message.id}
              className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-stone-900">{message.name}</p>
                  <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
                    <a
                      href={`mailto:${message.email}`}
                      className="text-brand-forest hover:underline"
                    >
                      {message.email}
                    </a>
                    <a
                      href={`tel:${message.phone}`}
                      className="text-brand-forest hover:underline"
                    >
                      {message.phone}
                    </a>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="whitespace-nowrap text-xs text-stone-400">
                    {formatDate(message.createdAt)}
                  </span>
                  <ContactMessageStatusSelect id={message.id} status={message.status} />
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-stone-700">
                {message.message}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
