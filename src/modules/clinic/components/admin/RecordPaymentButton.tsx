"use client";

import { useState, useTransition } from "react";
import { recordBookingPaymentAction } from "@/modules/clinic/server/actions/bookingPaymentActions";

interface RecordPaymentButtonProps {
  appointmentId: string;
  amountLabel: string;
}

// v0 settles in person: no gateway, no webhook. An admin states what was
// collected at the front desk, and the action attaches THEIR user id server-side
// — "who took the money" is never a client-assertable field.
const METHOD_NOTES = ["Cash", "Debit", "Square POS"] as const;

export default function RecordPaymentButton({
  appointmentId,
  amountLabel,
}: RecordPaymentButtonProps) {
  const [open, setOpen] = useState(false);
  const [methodNote, setMethodNote] = useState<string>(METHOD_NOTES[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function record(): void {
    setError(null);
    startTransition(async () => {
      const result = await recordBookingPaymentAction({
        appointmentId,
        status: "paid",
        methodNote,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // The action revalidates this route; the row leaves the unpaid list.
      setOpen(false);
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-sm border border-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
      >
        Record payment
      </button>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <label className="sr-only" htmlFor={`method-${appointmentId}`}>
        Payment method
      </label>
      <select
        id={`method-${appointmentId}`}
        value={methodNote}
        onChange={(event) => setMethodNote(event.target.value)}
        className="rounded-sm border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        {METHOD_NOTES.map((note) => (
          <option key={note} value={note}>
            {note}
          </option>
        ))}
      </select>

      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={pending}
          onClick={record}
          className="rounded-sm bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Saving…" : `Mark ${amountLabel} paid`}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setOpen(false)}
          className="rounded-sm border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-stone-50"
        >
          Cancel
        </button>
      </div>

      {error ? (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      ) : null}
    </div>
  );
}
