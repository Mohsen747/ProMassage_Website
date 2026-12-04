"use client";

import { useWeeklyHoursEditor, type InitialShift } from "@/modules/clinic/hooks/useWeeklyHoursEditor";
import {
  WEEKDAY_DISPLAY_ORDER,
  WEEKDAY_LABELS,
} from "@/modules/clinic/components/admin/scheduleFormat";
import FormAlert from "@/shared/auth/FormAlert";
import Button from "@/components/ui/Button";

// Weekly working hours at Hymus. A day with no rows is a day off; several rows
// on one day are split shifts (e.g. a lunch break).

interface Props {
  practitionerId: string;
  initialShifts: InitialShift[];
}

const timeClass =
  "w-28 rounded-sm border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500";

export default function WeeklyHoursEditor({ practitionerId, initialShifts }: Props) {
  const { rows, error, saved, pending, addShift, removeShift, updateShift, save } =
    useWeeklyHoursEditor(practitionerId, initialShifts);

  return (
    <div className="space-y-5">
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {saved ? <FormAlert tone="success">Weekly hours saved. The booking page now uses them.</FormAlert> : null}

      <ul className="divide-y divide-stone-100">
        {WEEKDAY_DISPLAY_ORDER.map((weekday) => {
          const dayRows = rows.filter((row) => row.weekday === weekday);
          const label = WEEKDAY_LABELS[weekday];
          return (
            <li key={weekday} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
              <span className="w-28 shrink-0 pt-1.5 text-sm font-medium text-stone-800">{label}</span>
              <div className="flex flex-1 flex-col gap-2">
                {dayRows.length === 0 ? <span className="pt-1.5 text-sm text-stone-400">Day off</span> : null}
                {dayRows.map((row) => (
                  <div key={row.key} className="flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      step={900}
                      aria-label={`${label} start`}
                      value={row.start}
                      onChange={(event) => updateShift(row.key, "start", event.target.value)}
                      className={timeClass}
                    />
                    <span className="text-stone-400">to</span>
                    <input
                      type="time"
                      step={900}
                      aria-label={`${label} end`}
                      value={row.end}
                      onChange={(event) => updateShift(row.key, "end", event.target.value)}
                      className={timeClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeShift(row.key)}
                      className="text-sm font-medium text-red-600 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => addShift(weekday)}
                className="self-start pt-1.5 text-sm font-medium text-brand-forest hover:text-brand-700"
              >
                + Add shift
              </button>
            </li>
          );
        })}
      </ul>

      <Button type="button" variant="primary" onClick={save} disabled={pending}>
        {pending ? "Saving…" : "Save weekly hours"}
      </Button>
    </div>
  );
}
