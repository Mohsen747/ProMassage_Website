"use client";

import { useEffect } from "react";
import type { ServiceSlug } from "@/data/serviceBase";
import SlotPicker from "@/modules/clinic/components/SlotPicker";
import GuestDetailsForm from "@/modules/clinic/components/GuestDetailsForm";
import {
  formatPrice,
  formatDateLong,
  formatTime,
  todayInTimezone,
} from "@/modules/clinic/components/formatBooking";
import {
  useBookingFlow,
  type BookingPractitioner,
} from "@/modules/clinic/hooks/useBookingFlow";

/** Display copy for one treatment, resolved server-side from the catalog. */
export interface ServiceOption {
  slug: ServiceSlug;
  title: string;
  priceCents: number;
  durationMinutes: number;
}

interface BookingFlowProps {
  locationId: string;
  timezone: string;
  practitioners: BookingPractitioner[];
  /** Every catalog treatment, keyed by slug — practitioners index into this. */
  services: Record<string, ServiceOption>;
  /**
   * Optional submit-in-flight signal. The booking sheet uses it to refuse to
   * close mid-submit; the standalone /book page has nothing to tell.
   */
  onBusyChange?: (busy: boolean) => void;
}

const stepHeadingClass = "font-serif text-xl text-stone-900";
const stepNumberClass =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white";

function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-5 flex items-center gap-3">
        <span className={stepNumberClass}>{number}</span>
        <h2 className={stepHeadingClass}>{title}</h2>
      </div>
      {children}
    </section>
  );
}

/**
 * Guest booking for the Hymus location: therapist → treatment → day → time →
 * details. No login anywhere in this flow, by design (module README) — the
 * client's own contact fields are the whole record.
 */
export default function BookingFlow({
  locationId,
  timezone,
  practitioners,
  services,
  onBusyChange,
}: BookingFlowProps) {
  const flow = useBookingFlow({ locationId, timezone, practitioners });

  useEffect(() => {
    onBusyChange?.(flow.submitting);
  }, [flow.submitting, onBusyChange]);

  const practitioner = practitioners.find((entry) => entry.id === flow.practitionerId) ?? null;
  const service = flow.serviceSlug ? services[flow.serviceSlug] ?? null : null;
  const readyToSubmit = Boolean(practitioner && service && flow.selectedSlot);

  return (
    <div className="space-y-6">
      <Step number={1} title="Choose your therapist">
        <ul className="grid gap-3 sm:grid-cols-2">
          {practitioners.map((entry) => {
            const selected = entry.id === flow.practitionerId;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => flow.selectPractitioner(entry.id)}
                  className={`w-full rounded-sm border p-4 text-left transition ${
                    selected
                      ? "border-brand-600 bg-brand-50"
                      : "border-stone-300 bg-white hover:border-brand-600"
                  }`}
                >
                  <span className="block text-sm font-semibold text-stone-900">
                    {entry.firstName} {entry.lastName}
                  </span>
                  {entry.bio ? (
                    <span className="mt-1 block text-xs leading-relaxed text-stone-600">
                      {entry.bio}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </Step>

      <Step number={2} title="Choose your treatment">
        {!practitioner ? (
          <p className="text-sm text-stone-500">Choose a therapist first.</p>
        ) : practitioner.serviceSlugs.length === 0 ? (
          <p className="text-sm text-stone-600">
            This therapist has no treatments listed online yet — please call the clinic.
          </p>
        ) : (
          <ul className="space-y-2">
            {practitioner.serviceSlugs.map((slug) => {
              const option = services[slug];
              if (!option) return null;
              const selected = slug === flow.serviceSlug;
              return (
                <li key={slug}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => flow.selectService(slug)}
                    className={`flex w-full items-center justify-between gap-4 rounded-sm border px-4 py-3 text-left transition ${
                      selected
                        ? "border-brand-600 bg-brand-50"
                        : "border-stone-300 bg-white hover:border-brand-600"
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-stone-900">
                        {option.title}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {option.durationMinutes} minutes
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-brand-700">
                      {formatPrice(option.priceCents)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Step>

      <Step number={3} title="Pick a time">
        {!practitioner || !service ? (
          <p className="text-sm text-stone-500">Choose a therapist and treatment first.</p>
        ) : (
          <SlotPicker
            date={flow.date}
            minDate={todayInTimezone(timezone)}
            timezone={timezone}
            slots={flow.slots}
            loading={flow.slotsLoading}
            error={flow.slotsError}
            selectedSlot={flow.selectedSlot}
            onDateChange={flow.setDate}
            onSelectSlot={flow.selectSlot}
          />
        )}
      </Step>

      <Step number={4} title="Your details">
        {readyToSubmit && flow.selectedSlot && service && practitioner ? (
          <div className="mb-6 rounded-sm border border-brand-200 bg-brand-50 px-4 py-4 text-sm text-stone-700">
            <p className="font-semibold text-stone-900">{service.title}</p>
            <p className="mt-1">
              with {practitioner.firstName} {practitioner.lastName}
            </p>
            <p className="mt-1">
              {formatDateLong(flow.selectedSlot.startsAt, timezone)} at{" "}
              {formatTime(flow.selectedSlot.startsAt, timezone)}
            </p>
            <p className="mt-1 font-semibold text-brand-700">
              {formatPrice(service.priceCents)} · {service.durationMinutes} minutes
            </p>
          </div>
        ) : (
          <p className="mb-6 text-sm text-stone-500">
            Choose a time above, then fill in your details.
          </p>
        )}

        <GuestDetailsForm
          disabled={!readyToSubmit}
          submitting={flow.submitting}
          formError={flow.formError}
          fieldErrors={flow.fieldErrors}
          submitLabel="Confirm booking"
          honeypotRef={flow.honeypotRef}
          onSubmit={flow.submit}
        />
      </Step>
    </div>
  );
}
