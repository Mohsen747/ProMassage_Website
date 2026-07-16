"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import {
  createIntakeAction,
  updateIntakeAction,
} from "@/modules/education/server/actions/scheduleActions";
import {
  INTAKE_SEASON_ORDER,
  INTAKE_STATUS_LABELS,
  INTAKE_STATUS_ORDER,
} from "@/modules/education/constants";
import type { IntakeSeason, IntakeStatus } from "@/modules/education/types/schedule";
import FormAlert from "@/shared/auth/FormAlert";
import Button from "@/components/ui/Button";

export interface IntakeFormValues {
  season: IntakeSeason;
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  capacity: number;
  status: IntakeStatus;
}

interface IntakeFormProps {
  mode: "create" | "edit";
  courseId: string;
  /** Present in edit mode — the intake being updated. */
  intakeId?: string;
  defaults?: IntakeFormValues;
}

const inputClass =
  "w-full rounded-sm border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500";
const labelClass = "mb-1.5 block text-sm font-medium text-stone-700";
const fieldErrorClass = "mt-1.5 block text-xs text-red-600";

const EMPTY: IntakeFormValues = {
  season: "Fall",
  year: new Date().getFullYear(),
  startDate: "",
  endDate: "",
  capacity: 12,
  status: "scheduled",
};

export default function IntakeForm({ mode, courseId, intakeId, defaults }: IntakeFormProps) {
  const router = useRouter();
  const initial = defaults ?? EMPTY;
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const data = new FormData(event.currentTarget);
    const payload = {
      season: String(data.get("season") ?? "") as IntakeSeason,
      year: String(data.get("year") ?? ""),
      startDate: String(data.get("startDate") ?? ""),
      endDate: String(data.get("endDate") ?? ""),
      capacity: String(data.get("capacity") ?? ""),
      status: String(data.get("status") ?? "") as IntakeStatus,
    };

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createIntakeAction(courseId, payload)
          : await updateIntakeAction(intakeId as string, payload);

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? "Please fix the highlighted fields." : result.error);
        return;
      }
      router.push(`/admin/courses/${courseId}/intakes`);
      router.refresh();
    });
  }

  const err = (name: string): string | null => fieldErrors[name]?.[0] ?? null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="season" className={labelClass}>
            Season
          </label>
          <select id="season" name="season" defaultValue={initial.season} className={inputClass}>
            {INTAKE_SEASON_ORDER.map((season) => (
              <option key={season} value={season}>
                {season}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="year" className={labelClass}>
            Year
          </label>
          <input id="year" name="year" type="number" min={2020} max={2100} required defaultValue={initial.year} className={inputClass} />
          {err("year") ? <span className={fieldErrorClass}>{err("year")}</span> : null}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="startDate" className={labelClass}>
            Start date
          </label>
          <input id="startDate" name="startDate" type="date" required defaultValue={initial.startDate} className={inputClass} />
          {err("startDate") ? <span className={fieldErrorClass}>{err("startDate")}</span> : null}
        </div>
        <div>
          <label htmlFor="endDate" className={labelClass}>
            End date
          </label>
          <input id="endDate" name="endDate" type="date" required defaultValue={initial.endDate} className={inputClass} />
          {err("endDate") ? <span className={fieldErrorClass}>{err("endDate")}</span> : null}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="capacity" className={labelClass}>
            Capacity
          </label>
          <input id="capacity" name="capacity" type="number" min={1} max={1000} required defaultValue={initial.capacity} className={inputClass} />
          {err("capacity") ? <span className={fieldErrorClass}>{err("capacity")}</span> : null}
        </div>
        <div>
          <label htmlFor="status" className={labelClass}>
            Status
          </label>
          <select id="status" name="status" defaultValue={initial.status} className={inputClass}>
            {INTAKE_STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {INTAKE_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : mode === "create" ? "Create intake" : "Save changes"}
        </Button>
        <Button href={`/admin/courses/${courseId}/intakes`} variant="outlineStone">
          Cancel
        </Button>
      </div>
    </form>
  );
}
