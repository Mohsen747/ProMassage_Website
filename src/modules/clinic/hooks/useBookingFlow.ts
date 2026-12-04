"use client";

import { useCallback, useEffect, useState, useTransition, type RefObject } from "react";
import { useRouter } from "@/i18n/navigation";
import type { ServiceSlug } from "@/data/serviceBase";
import type { BookableSlot } from "@/modules/clinic/services/availabilityService";
import { bookAppointmentSchema } from "@/modules/clinic/validators/appointmentSchema";
import {
  getBookableSlotsAction,
  submitBookingAction,
} from "@/modules/clinic/server/actions/bookingActions";
import { todayInTimezone } from "@/modules/clinic/components/formatBooking";
import { useFormGuard } from "@/shared/abuse/useFormGuard";

// Booking selection state, slot loading and submission. Owns no UI — mirrors
// `useEnrollmentForm` in the academy module, including validating client-side
// with the SAME Zod schema the action re-validates with (defense in depth).

/** A therapist as the picker needs them: identity plus what they offer. */
export interface BookingPractitioner {
  id: string;
  firstName: string;
  lastName: string;
  bio: string | null;
  serviceSlugs: ServiceSlug[];
}

/** The guest's own details — there is no account and no session on this path. */
export interface GuestDetails {
  clientFirstName: string;
  clientLastName: string;
  clientEmail: string;
  clientPhone: string;
  clientNotes: string;
}

interface UseBookingFlowArgs {
  locationId: string;
  timezone: string;
  practitioners: BookingPractitioner[];
}

interface UseBookingFlowResult {
  practitionerId: string | null;
  serviceSlug: ServiceSlug | null;
  date: string;
  selectedSlot: BookableSlot | null;
  slots: BookableSlot[];
  slotsLoading: boolean;
  slotsError: string | null;
  submitting: boolean;
  formError: string | null;
  fieldErrors: Record<string, string[]>;
  /** Pass to the guest form's `HoneypotField`. */
  honeypotRef: RefObject<HTMLInputElement>;
  selectPractitioner: (id: string) => void;
  selectService: (slug: ServiceSlug) => void;
  setDate: (date: string) => void;
  selectSlot: (slot: BookableSlot | null) => void;
  submit: (guest: GuestDetails) => void;
}

export function useBookingFlow({
  locationId,
  timezone,
  practitioners,
}: UseBookingFlowArgs): UseBookingFlowResult {
  const router = useRouter();

  const [practitionerId, setPractitionerId] = useState<string | null>(null);
  const [serviceSlug, setServiceSlug] = useState<ServiceSlug | null>(null);
  const [date, setDateState] = useState<string>(() => todayInTimezone(timezone));
  const [selectedSlot, setSelectedSlot] = useState<BookableSlot | null>(null);

  const [slots, setSlots] = useState<BookableSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, startTransition] = useTransition();
  const { honeypotRef, guardFields } = useFormGuard();

  // Changing any part of the question invalidates the answer, so the chosen
  // slot is dropped rather than left pointing at a stale list.
  const selectPractitioner = useCallback(
    (id: string) => {
      setPractitionerId(id);
      setSelectedSlot(null);
      // Keep the treatment only if the new therapist also offers it.
      setServiceSlug((current) => {
        const next = practitioners.find((practitioner) => practitioner.id === id);
        return current && next?.serviceSlugs.includes(current) ? current : null;
      });
    },
    [practitioners]
  );

  const selectService = useCallback((slug: ServiceSlug) => {
    setServiceSlug(slug);
    setSelectedSlot(null);
  }, []);

  const setDate = useCallback((next: string) => {
    setDateState(next);
    setSelectedSlot(null);
  }, []);

  const selectSlot = useCallback((slot: BookableSlot | null) => {
    setSelectedSlot(slot);
    setFormError(null);
  }, []);

  // Load slots whenever the (practitioner, treatment, day) triple is complete.
  // `cancelled` guards against a slow response for an earlier day overwriting a
  // newer one — the user can change the date faster than the query returns.
  useEffect(() => {
    if (!practitionerId || !serviceSlug) {
      setSlots([]);
      return;
    }

    let cancelled = false;
    setSlotsLoading(true);
    setSlotsError(null);

    void getBookableSlotsAction({ locationId, practitionerId, serviceSlug, date }).then(
      (result) => {
        if (cancelled) return;
        setSlotsLoading(false);
        if (!result.ok) {
          setSlots([]);
          setSlotsError(result.error);
          return;
        }
        // Server actions serialize Dates to strings over the wire.
        setSlots(
          result.data.map((slot) => ({
            ...slot,
            startsAt: new Date(slot.startsAt),
            endsAt: new Date(slot.endsAt),
          }))
        );
      }
    );

    return () => {
      cancelled = true;
    };
  }, [locationId, practitionerId, serviceSlug, date]);

  function submit(guest: GuestDetails): void {
    setFieldErrors({});
    setFormError(null);

    if (!practitionerId || !serviceSlug || !selectedSlot) {
      setFormError("Please choose a therapist, a treatment and a time first.");
      return;
    }

    const payload = {
      locationId,
      practitionerId,
      serviceSlug,
      startsAt: selectedSlot.startsAt,
      clientFirstName: guest.clientFirstName,
      clientLastName: guest.clientLastName,
      clientEmail: guest.clientEmail,
      clientPhone: guest.clientPhone,
      ...(guest.clientNotes.trim() ? { clientNotes: guest.clientNotes.trim() } : {}),
    };

    const parsed = bookAppointmentSchema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors as Record<string, string[]>);
      return;
    }

    startTransition(async () => {
      const result = await submitBookingAction({ ...parsed.data, ...guardFields() });
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        // The slot may have just been taken — refresh the day's list so the
        // client is choosing from what is actually still open.
        setSelectedSlot(null);
        return;
      }
      router.push(`/book/confirmation/${result.data.appointment.confirmationCode}`);
    });
  }

  return {
    practitionerId,
    serviceSlug,
    date,
    selectedSlot,
    slots,
    slotsLoading,
    slotsError,
    submitting,
    formError,
    fieldErrors,
    honeypotRef,
    selectPractitioner,
    selectService,
    setDate,
    selectSlot,
    submit,
  };
}
