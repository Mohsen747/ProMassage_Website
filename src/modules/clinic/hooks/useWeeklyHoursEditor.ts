"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { setWeeklyHoursAction } from "@/modules/clinic/server/actions/practitionerAdminActions";
import {
  minuteToTimeInput,
  timeInputToMinute,
} from "@/modules/clinic/components/admin/scheduleFormat";

// Client state for the weekly hours grid: a list of editable shift rows that is
// converted to minutes and saved in one go (the server replaces the whole
// open-ended weekly pattern, so partial saves cannot leave a mixed schedule).

export interface ShiftRow {
  key: string;
  weekday: number;
  start: string;
  end: string;
}

export interface InitialShift {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

const DEFAULT_START = "09:00";
const DEFAULT_END = "17:00";

let rowCounter = 0;
function nextKey(): string {
  rowCounter += 1;
  return `shift-${rowCounter}`;
}

export function useWeeklyHoursEditor(practitionerId: string, initialShifts: InitialShift[]) {
  const router = useRouter();
  const [rows, setRows] = useState<ShiftRow[]>(() =>
    initialShifts.map((shift) => ({
      key: nextKey(),
      weekday: shift.weekday,
      start: minuteToTimeInput(shift.startMinute),
      end: minuteToTimeInput(shift.endMinute),
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function addShift(weekday: number): void {
    setSaved(false);
    setRows((current) => [
      ...current,
      { key: nextKey(), weekday, start: DEFAULT_START, end: DEFAULT_END },
    ]);
  }

  function removeShift(key: string): void {
    setSaved(false);
    setRows((current) => current.filter((row) => row.key !== key));
  }

  function updateShift(key: string, field: "start" | "end", value: string): void {
    setSaved(false);
    setRows((current) => current.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  }

  function save(): void {
    setError(null);
    setSaved(false);

    const shifts = rows.map((row) => ({
      weekday: row.weekday,
      startMinute: timeInputToMinute(row.start),
      endMinute: timeInputToMinute(row.end),
    }));
    if (shifts.some((shift) => shift.startMinute === null || shift.endMinute === null)) {
      setError("Every shift needs a valid start and end time.");
      return;
    }

    startTransition(async () => {
      const result = await setWeeklyHoursAction(practitionerId, { shifts });
      if (!result.ok) {
        const detail = result.fieldErrors?.shifts?.[0];
        setError(detail ?? result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return { rows, error, saved, pending, addShift, removeShift, updateShift, save };
}
