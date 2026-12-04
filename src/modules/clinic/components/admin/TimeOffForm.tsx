"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { addTimeOffAction } from "@/modules/clinic/server/actions/practitionerAdminActions";
import { timeInputToMinute } from "@/modules/clinic/components/admin/scheduleFormat";
import FormAlert from "@/shared/auth/FormAlert";
import Button from "@/components/ui/Button";

// Add one dated override: a day off, a few blocked hours, or an extra shift.
// Leaving both times empty on a "time off" entry blocks the whole day.

interface Props {
  practitionerId: string;
  /** Local calendar date (YYYY-MM-DD) — the earliest date offered. */
  minDate: string;
}

const inputClass =
  "w-full rounded-sm border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500";
const labelClass = "mb-1 block text-xs font-medium text-stone-600";

function toMinuteOrNull(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").trim();
  return text ? timeInputToMinute(text) : null;
}

export default function TimeOffForm({ practitionerId, minDate }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      date: String(data.get("date") ?? ""),
      kind: String(data.get("kind") ?? "block"),
      startMinute: toMinuteOrNull(data.get("start")),
      endMinute: toMinuteOrNull(data.get("end")),
      note: String(data.get("note") ?? ""),
    };

    startTransition(async () => {
      const result = await addTimeOffAction(practitionerId, payload);
      if (!result.ok) {
        const firstFieldError = Object.values(result.fieldErrors ?? {})[0]?.[0];
        setError(firstFieldError ?? result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="sm:col-span-2">
          <label htmlFor="timeoff-date" className={labelClass}>Date</label>
          <input id="timeoff-date" name="date" type="date" min={minDate} required className={inputClass} />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="timeoff-kind" className={labelClass}>Type</label>
          <select id="timeoff-kind" name="kind" defaultValue="block" className={inputClass}>
            <option value="block">Time off (unavailable)</option>
            <option value="extra">Extra shift (available)</option>
          </select>
        </div>
        <div className="sm:col-span-1">
          <label htmlFor="timeoff-start" className={labelClass}>From</label>
          <input id="timeoff-start" name="start" type="time" step={900} className={inputClass} />
        </div>
        <div className="sm:col-span-1">
          <label htmlFor="timeoff-end" className={labelClass}>To</label>
          <input id="timeoff-end" name="end" type="time" step={900} className={inputClass} />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="timeoff-note" className={labelClass}>Note (staff only)</label>
          <input id="timeoff-note" name="note" maxLength={200} className={inputClass} />
        </div>
      </div>
      <p className="text-xs text-stone-500">
        Leave the times empty to block the whole day. An extra shift needs both times.
      </p>
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Adding…" : "Add entry"}
      </Button>
    </form>
  );
}
