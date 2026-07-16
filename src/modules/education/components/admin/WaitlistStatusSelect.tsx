"use client";

import { useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { updateWaitlistStatusAction } from "@/modules/education/server/actions/waitlistActions";
import type { WaitlistStatus } from "@/modules/education/types/waitlist";

interface WaitlistStatusSelectProps {
  id: string;
  status: WaitlistStatus;
}

const OPTIONS: Array<{ value: WaitlistStatus; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "contacted", label: "Contacted" },
  { value: "enrolled", label: "Enrolled" },
];

// Inline status change for a waitlist row — persists immediately, then refreshes.
export default function WaitlistStatusSelect({ id, status }: WaitlistStatusSelectProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onChange(event: React.ChangeEvent<HTMLSelectElement>): void {
    const next = event.target.value as WaitlistStatus;
    startTransition(async () => {
      await updateWaitlistStatusAction(id, next);
      router.refresh();
    });
  }

  return (
    <select
      value={status}
      onChange={onChange}
      disabled={pending}
      aria-label="Waitlist status"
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
