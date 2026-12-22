import type { Metadata } from "next";
import { requireRole } from "@/shared/auth/session";
import * as contactMessageService from "@/modules/crm/services/contactMessageService";
import ContactMessageCard from "@/modules/crm/components/admin/ContactMessageCard";
import { CONTACT_REPLY_TO_EMAIL } from "@/modules/marketing/server/email/emailConfig";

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
          {messages.length} contact messages. Reply by email from the box under each message:
          the sender gets your reply, their answers come back to {CONTACT_REPLY_TO_EMAIL}, and the
          message is marked Responded.
        </p>
      </header>

      {messages.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          No messages yet.
        </div>
      ) : (
        <ul className="space-y-4">
          {messages.map((message) => (
            <ContactMessageCard key={message.id} message={message} />
          ))}
        </ul>
      )}
    </div>
  );
}
