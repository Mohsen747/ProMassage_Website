"use client";

import { useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { updateContactMessageStatusAction } from "@/modules/crm/server/actions/contactActions";
import type { ContactMessageStatus } from "@/modules/crm/types/contactMessage";

interface ContactMessageStatusSelectProps {
  id: string;
  status: ContactMessageStatus;
}

const OPTIONS: Array<{ value: ContactMessageStatus; label: string }> = [
  { value: "new", label: "New" },
  { value: "read", label: "Read" },
  { value: "responded", label: "Responded" },
];

// Inline status change for a contact message. No email is sent; sending a reply
// from the panel sets "Responded" automatically, and this still allows manual
// changes (e.g. after a phone call).
export default function ContactMessageStatusSelect({
  id,
  status,
}: ContactMessageStatusSelectProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onChange(event: React.ChangeEvent<HTMLSelectElement>): void {
    const next = event.target.value as ContactMessageStatus;
    startTransition(async () => {
      await updateContactMessageStatusAction(id, next);
      router.refresh();
    });
  }

  return (
    <select
      value={status}
      onChange={onChange}
      disabled={pending}
      aria-label="Message status"
      className="rounded-md border border-stone-300 bg-white px-2 py-1 text-sm text-stone-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-60"
    >
      {OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
