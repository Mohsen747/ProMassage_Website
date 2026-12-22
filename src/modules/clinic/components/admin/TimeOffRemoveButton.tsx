"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { removeTimeOffAction } from "@/modules/clinic/server/actions/practitionerAdminActions";

// Remove one dated override. Existing appointments are never touched — removing
// time off only reopens slots for new bookings.

interface Props {
  practitionerId: string;
  exceptionId: string;
}

export default function TimeOffRemoveButton({ practitionerId, exceptionId }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onRemove(): void {
    setError(null);
    startTransition(async () => {
      const result = await removeTimeOffAction(practitionerId, exceptionId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={onRemove}
        disabled={pending}
        className="text-sm font-medium text-red-600 transition-colors hover:text-red-700 disabled:opacity-60"
      >
        {pending ? "Removing…" : "Remove"}
      </button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
