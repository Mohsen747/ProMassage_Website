"use client";

import type { BookableSlot } from "@/modules/clinic/services/availabilityService";
import {
  formatCalendarDate,
  formatTime,
  shiftCalendarDate,
} from "@/modules/clinic/components/formatBooking";

interface SlotPickerProps {
  date: string;
  /** Earliest selectable day — today in the clinic's timezone. */
  minDate: string;
  timezone: string;
  slots: BookableSlot[];
  loading: boolean;
  error: string | null;
  selectedSlot: BookableSlot | null;
  onDateChange: (date: string) => void;
  onSelectSlot: (slot: BookableSlot) => void;
}

// One day at a time. The availability service answers per calendar day
// (`getBookableSlots`), and there is deliberately no range query behind this —
// see the module README; a month view would mean a day-loop this UI should not own.
export default function SlotPicker({
  date,
  minDate,
  timezone,
  slots,
  loading,
  error,
  selectedSlot,
  onDateChange,
  onSelectSlot,
}: SlotPickerProps) {
  const atEarliestDay = date <= minDate;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={atEarliestDay}
          onClick={() => onDateChange(shiftCalendarDate(date, -1))}
          className="rounded-sm border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Previous day
        </button>

        <label className="sr-only" htmlFor="booking-date">
          Appointment date
        </label>
        <input
          id="booking-date"
          type="date"
          value={date}
          min={minDate}
          onChange={(event) => onDateChange(event.target.value)}
          className="rounded-sm border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 transition focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
        />

        <button
          type="button"
          onClick={() => onDateChange(shiftCalendarDate(date, 1))}
          className="rounded-sm border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50"
        >
          Next day →
        </button>
      </div>

      <p className="mb-4 text-sm font-medium text-stone-900">{formatCalendarDate(date)}</p>

      {error ? (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      ) : loading ? (
        <p className="py-6 text-sm text-stone-500">Loading available times…</p>
      ) : slots.length === 0 ? (
        <p className="rounded-sm border border-stone-200 bg-stone-50 px-4 py-6 text-sm text-stone-600">
          No times available on this day. Try another date — or call the clinic if you need
          something sooner.
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {slots.map((slot) => {
            const value = slot.startsAt.toISOString();
            const selected = selectedSlot?.startsAt.toISOString() === value;
            return (
              <li key={value}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectSlot(slot)}
                  className={`w-full rounded-sm border px-2 py-2.5 text-sm font-medium transition ${
                    selected
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-stone-300 bg-white text-stone-700 hover:border-brand-600 hover:text-brand-700"
                  }`}
                >
                  {formatTime(slot.startsAt, timezone)}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
