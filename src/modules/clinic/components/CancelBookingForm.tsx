"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { cancelBookingAction } from "@/modules/clinic/server/actions/cancellationActions";

interface CancelBookingFormProps {
  cancellationToken: string;
}

/**
 * Confirm step for the emailed cancel link. The preview already ran server-side,
 * but the window can close between the page render and the click, so a
 * `CancellationClosedError` here is expected rather than exceptional — its
 * message reaches the client verbatim through `runAction` and is shown as-is.
 */
export default function CancelBookingForm({ cancellationToken }: CancelBookingFormProps) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await cancelBookingAction({
        cancellationToken,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Re-render the server component so it shows the cancelled state.
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error ? (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      <div>
        <label
          className="mb-1.5 block text-sm font-medium text-stone-700"
          htmlFor="cancellationReason"
        >
          Reason <span className="text-stone-400">(optional)</span>
        </label>
        <textarea
          id="cancellationReason"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="w-full rounded-sm border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Letting us know helps, but is not required."
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-sm bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Cancelling…" : "Cancel my appointment"}
      </button>
    </form>
  );
}
