"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { deleteIntakeAction } from "@/modules/education/server/actions/scheduleActions";

interface IntakeDeleteButtonProps {
  intakeId: string;
}

// Hard-delete an intake. The action blocks deletion once it has enrollments and
// returns that message, which is surfaced inline here.
export default function IntakeDeleteButton({ intakeId }: IntakeDeleteButtonProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onDelete(): void {
    if (!window.confirm("Delete this intake? This cannot be undone.")) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteIntakeAction(intakeId);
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
        onClick={onDelete}
        disabled={pending}
        className="text-sm font-medium text-red-600 transition-colors hover:text-red-700 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete"}
      </button>
      {error ? <span className="max-w-[16rem] text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
