"use client";

import { useState, useTransition } from "react";
import type { AppointmentStatus } from "@/modules/clinic/types/appointment";
import { setAppointmentStatusAction } from "@/modules/clinic/server/actions/appointmentAdminActions";

interface AppointmentStatusActionsProps {
  appointmentId: string;
  status: AppointmentStatus;
}

// Day-sheet row actions. The admin path has no time cutoff on purpose — staff
// correct the record after the fact, unlike the client's self-serve cancel.
const TRANSITIONS: Array<{ status: AppointmentStatus; label: string; className: string }> = [
  {
    status: "completed",
    label: "Complete",
    className: "border-emerald-300 text-emerald-700 hover:bg-emerald-50",
  },
  {
    status: "no_show",
    label: "No-show",
    className: "border-amber-300 text-amber-700 hover:bg-amber-50",
  },
  {
    status: "cancelled",
    label: "Cancel",
    className: "border-red-300 text-red-700 hover:bg-red-50",
  },
];

export default function AppointmentStatusActions({
  appointmentId,
  status,
}: AppointmentStatusActionsProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function apply(next: AppointmentStatus): void {
    setError(null);
    startTransition(async () => {
      const result = await setAppointmentStatusAction({ appointmentId, status: next });
      if (!result.ok) setError(result.error);
      // On success the action revalidates this route, so the row re-renders itself.
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        {TRANSITIONS.map((transition) => (
          <button
            key={transition.status}
            type="button"
            disabled={pending || status === transition.status}
            onClick={() => apply(transition.status)}
            className={`rounded-sm border px-2.5 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${transition.className}`}
          >
            {transition.label}
          </button>
        ))}
      </div>
      {error ? (
        <span role="alert" className="text-xs text-red-600">
          {error}
        </span>
      ) : null}
    </div>
  );
}
