"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import {
  createPractitionerAction,
  updatePractitionerAction,
} from "@/modules/clinic/server/actions/practitionerAdminActions";
import FormAlert from "@/shared/auth/FormAlert";
import Button from "@/components/ui/Button";

// Create / edit a therapist's details and the treatments they offer. The slug is
// derived server-side from the name at creation and never edited here.

export interface PractitionerFormValues {
  firstName: string;
  lastName: string;
  email: string;
  bio: string;
  bufferMinutes: number;
  isActive: boolean;
  serviceSlugs: string[];
}

export interface ServiceOptionView {
  slug: string;
  label: string;
}

interface Props {
  mode: "create" | "edit";
  practitionerId?: string;
  serviceOptions: ServiceOptionView[];
  defaults?: PractitionerFormValues;
}

const inputClass =
  "w-full rounded-sm border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500";
const labelClass = "mb-1.5 block text-sm font-medium text-stone-700";
const fieldErrorClass = "mt-1.5 block text-xs text-red-600";

const EMPTY: PractitionerFormValues = {
  firstName: "",
  lastName: "",
  email: "",
  bio: "",
  bufferMinutes: 15,
  isActive: true,
  serviceSlugs: [],
};

export default function PractitionerForm({ mode, practitionerId, serviceOptions, defaults }: Props) {
  const router = useRouter();
  const initial = defaults ?? EMPTY;
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSaved(false);

    const data = new FormData(event.currentTarget);
    const payload = {
      firstName: String(data.get("firstName") ?? ""),
      lastName: String(data.get("lastName") ?? ""),
      email: String(data.get("email") ?? ""),
      bio: String(data.get("bio") ?? ""),
      bufferMinutes: String(data.get("bufferMinutes") ?? ""),
      isActive: data.get("isActive") === "on",
      serviceSlugs: data.getAll("serviceSlugs").map(String),
    };

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createPractitionerAction(payload)
          : await updatePractitionerAction(practitionerId as string, payload);

      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.fieldErrors ? "Please fix the highlighted fields." : result.error);
        return;
      }
      if (mode === "create") {
        router.push(`/admin/clinic/practitioners/${result.data.id}`);
      } else {
        setSaved(true);
      }
      router.refresh();
    });
  }

  const err = (name: string): string | null => fieldErrors[name]?.[0] ?? null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      {saved ? <FormAlert tone="success">Therapist saved.</FormAlert> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="firstName" className={labelClass}>First name</label>
          <input id="firstName" name="firstName" required defaultValue={initial.firstName} className={inputClass} />
          {err("firstName") ? <span className={fieldErrorClass}>{err("firstName")}</span> : null}
        </div>
        <div>
          <label htmlFor="lastName" className={labelClass}>Last name</label>
          <input id="lastName" name="lastName" required defaultValue={initial.lastName} className={inputClass} />
          {err("lastName") ? <span className={fieldErrorClass}>{err("lastName")}</span> : null}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className={labelClass}>Email for booking notices</label>
          <input id="email" name="email" type="email" required defaultValue={initial.email} className={inputClass} />
          {err("email") ? <span className={fieldErrorClass}>{err("email")}</span> : null}
        </div>
        <div>
          <label htmlFor="bufferMinutes" className={labelClass}>Turnover between clients (minutes)</label>
          <input id="bufferMinutes" name="bufferMinutes" type="number" min={0} max={120} step={5} required defaultValue={initial.bufferMinutes} className={inputClass} />
          {err("bufferMinutes") ? <span className={fieldErrorClass}>{err("bufferMinutes")}</span> : null}
        </div>
      </div>

      <div>
        <label htmlFor="bio" className={labelClass}>Short bio (shown to clients, optional)</label>
        <textarea id="bio" name="bio" rows={3} defaultValue={initial.bio} className={inputClass} />
        {err("bio") ? <span className={fieldErrorClass}>{err("bio")}</span> : null}
      </div>

      <fieldset>
        <legend className={labelClass}>Treatments offered</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {serviceOptions.map((option) => (
            <label key={option.slug} className="flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                name="serviceSlugs"
                value={option.slug}
                defaultChecked={initial.serviceSlugs.includes(option.slug)}
                className="h-4 w-4 rounded border-stone-300 text-brand-600"
              />
              {option.label}
            </label>
          ))}
        </div>
        {err("serviceSlugs") ? <span className={fieldErrorClass}>{err("serviceSlugs")}</span> : null}
      </fieldset>

      <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
        <input type="checkbox" name="isActive" defaultChecked={initial.isActive} className="h-4 w-4 rounded border-stone-300 text-brand-600" />
        Active (can be booked online)
      </label>

      <div className="flex gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : mode === "create" ? "Create therapist" : "Save details"}
        </Button>
        <Button href="/admin/clinic/practitioners" variant="outlineStone">
          Back to list
        </Button>
      </div>
    </form>
  );
}
