"use client";

import { useState, type FormEvent, type RefObject } from "react";
import HoneypotField from "@/shared/abuse/HoneypotField";
import type { GuestDetails } from "@/modules/clinic/hooks/useBookingFlow";

interface GuestDetailsFormProps {
  disabled: boolean;
  submitting: boolean;
  formError: string | null;
  fieldErrors: Record<string, string[]>;
  submitLabel: string;
  honeypotRef: RefObject<HTMLInputElement>;
  onSubmit: (guest: GuestDetails) => void;
}

// Input styling mirrors ContactForm / EnrollForm for consistency across the site.
const inputClass =
  "w-full rounded-sm border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500";
const labelClass = "mb-1.5 block text-sm font-medium text-stone-700";
const fieldErrorClass = "mt-1.5 block text-xs text-red-600";

const EMPTY: GuestDetails = {
  clientFirstName: "",
  clientLastName: "",
  clientEmail: "",
  clientPhone: "",
  clientNotes: "",
};

/**
 * The guest's own contact details. Clinic booking has no account layer by
 * design (module README), so these fields ARE the client record — there is no
 * session to read a name from, unlike the academy enrollment form.
 */
export default function GuestDetailsForm({
  disabled,
  submitting,
  formError,
  fieldErrors,
  submitLabel,
  honeypotRef,
  onSubmit,
}: GuestDetailsFormProps) {
  const [guest, setGuest] = useState<GuestDetails>(EMPTY);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit(guest);
  }

  const update = (field: keyof GuestDetails) => (value: string) =>
    setGuest((current) => ({ ...current, [field]: value }));

  const firstFieldError = (name: string): string | null => fieldErrors[name]?.[0] ?? null;

  return (
    <form onSubmit={handleSubmit} noValidate className="relative space-y-5">
      <HoneypotField inputRef={honeypotRef} />
      {formError ? (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="clientFirstName">
            First name
          </label>
          <input
            id="clientFirstName"
            name="clientFirstName"
            value={guest.clientFirstName}
            onChange={(event) => update("clientFirstName")(event.target.value)}
            className={inputClass}
            autoComplete="given-name"
            required
          />
          {firstFieldError("clientFirstName") ? (
            <span className={fieldErrorClass}>{firstFieldError("clientFirstName")}</span>
          ) : null}
        </div>

        <div>
          <label className={labelClass} htmlFor="clientLastName">
            Last name
          </label>
          <input
            id="clientLastName"
            name="clientLastName"
            value={guest.clientLastName}
            onChange={(event) => update("clientLastName")(event.target.value)}
            className={inputClass}
            autoComplete="family-name"
            required
          />
          {firstFieldError("clientLastName") ? (
            <span className={fieldErrorClass}>{firstFieldError("clientLastName")}</span>
          ) : null}
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="clientEmail">
          Email
        </label>
        <input
          id="clientEmail"
          name="clientEmail"
          type="email"
          value={guest.clientEmail}
          onChange={(event) => update("clientEmail")(event.target.value)}
          className={inputClass}
          autoComplete="email"
          required
        />
        <span className="mt-1.5 block text-xs text-stone-500">
          Your confirmation code and cancellation link are sent here.
        </span>
        {firstFieldError("clientEmail") ? (
          <span className={fieldErrorClass}>{firstFieldError("clientEmail")}</span>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="clientPhone">
          Phone
        </label>
        <input
          id="clientPhone"
          name="clientPhone"
          type="tel"
          value={guest.clientPhone}
          onChange={(event) => update("clientPhone")(event.target.value)}
          className={inputClass}
          autoComplete="tel"
          required
        />
        {firstFieldError("clientPhone") ? (
          <span className={fieldErrorClass}>{firstFieldError("clientPhone")}</span>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="clientNotes">
          Anything we should know? <span className="text-stone-400">(optional)</span>
        </label>
        <textarea
          id="clientNotes"
          name="clientNotes"
          rows={3}
          value={guest.clientNotes}
          onChange={(event) => update("clientNotes")(event.target.value)}
          className={inputClass}
          placeholder="Injuries, areas to focus on or avoid, pregnancy…"
        />
        {firstFieldError("clientNotes") ? (
          <span className={fieldErrorClass}>{firstFieldError("clientNotes")}</span>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={disabled || submitting}
        className="w-full rounded-sm bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Booking…" : submitLabel}
      </button>

      <p className="text-center text-xs text-stone-500">
        No payment is taken now — you pay at the clinic after your treatment.
      </p>
    </form>
  );
}
