"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { markHealthFormReviewedAction } from "@/modules/health/server/actions/healthFormActions";
import Button from "@/components/ui/Button";

// Records that an admin has read a submission (who and when are stored).

interface Props {
  submissionId: string;
}

export default function MarkReviewedButton({ submissionId }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onClick(): void {
    setError(null);
    startTransition(async () => {
      const result = await markHealthFormReviewedAction(submissionId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button type="button" variant="primary" onClick={onClick} disabled={pending}>
        {pending ? "Saving…" : "Mark as reviewed"}
      </Button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
