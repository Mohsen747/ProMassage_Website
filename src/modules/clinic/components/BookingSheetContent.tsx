"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { siteConfig } from "@/config/site";
import LocationChoice from "@/modules/clinic/components/LocationChoice";
import BookingFlow from "@/modules/clinic/components/BookingFlow";
import {
  getBookingDirectoryAction,
  type BookingDirectory,
} from "@/modules/clinic/server/actions/directoryActions";

interface BookingSheetContentProps {
  /** Id the sheet's `aria-labelledby` points at; each step owns the heading. */
  headingId: string;
  /** Whether the sheet is open — drives the reset-on-close behaviour. */
  open: boolean;
  onClose: () => void;
  /** Reports submit-in-flight upward so the sheet refuses to close mid-booking. */
  onBusyChange: (busy: boolean) => void;
}

type Step = "location" | "loading" | "booking" | "unavailable";

/**
 * The sheet's two-step machine.
 *
 *   location ──┬─ Kirkland → JaneApp in a new tab, sheet closes. Step 2 never mounts.
 *              └─ Hymus    → loading → booking (or `unavailable` if the directory fails)
 *
 * The directory is fetched here, on the Hymus branch only. It is deliberately
 * not loaded with the page: this sheet is mounted in the layout on every route,
 * and preloading would put three queries on every page view.
 */
export default function BookingSheetContent({
  headingId,
  open,
  onClose,
  onBusyChange,
}: BookingSheetContentProps) {
  const t = useTranslations("bookingSheet");
  const [step, setStep] = useState<Step>("location");
  const [directory, setDirectory] = useState<BookingDirectory | null>(null);

  // Reset to step 1 once the sheet has closed. Runs on the closed edge rather
  // than during the close, so the panel does not visibly snap back to step 1
  // while it is still sliding down.
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => {
      setStep("location");
    }, 300);
    return () => clearTimeout(timer);
  }, [open]);

  const chooseKirkland = useCallback(() => {
    // A click handler rather than an <a target="_blank"> because the sheet has
    // to close behind it. The URL is untouched — Kirkland's JaneApp booking is
    // exactly what it always was (module README).
    window.open(siteConfig.ctas.bookingUrl, "_blank", "noopener,noreferrer");
    onClose();
  }, [onClose]);

  const chooseHymus = useCallback(async () => {
    setStep("loading");
    const result = await getBookingDirectoryAction();
    if (!result.ok || result.data.practitioners.length === 0) {
      setStep("unavailable");
      return;
    }
    setDirectory(result.data);
    setStep("booking");
  }, []);

  if (step === "location") {
    return (
      <LocationChoice
        headingId={headingId}
        onChooseKirkland={chooseKirkland}
        onChooseHymus={() => void chooseHymus()}
      />
    );
  }

  if (step === "loading") {
    return (
      <div className="py-16 text-center" style={{ animation: "fadeUp 0.35s ease-out both" }}>
        <h2 id={headingId} className="sr-only">
          {t("loading")}
        </h2>
        <span
          className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-stone-200 border-t-brand-600 motion-reduce:animate-none"
          aria-hidden
        />
        <p className="mt-4 text-sm text-stone-600">{t("loading")}</p>
      </div>
    );
  }

  if (step === "unavailable" || !directory) {
    return (
      <div className="py-10" style={{ animation: "fadeUp 0.35s ease-out both" }}>
        <h2 id={headingId} className="font-serif text-2xl text-stone-900">
          {t("hymusName")}
        </h2>
        <p className="mt-3 rounded-sm border border-stone-200 bg-white px-4 py-4 text-sm text-stone-600">
          {t("unavailable")}
        </p>
        <button
          type="button"
          onClick={() => setStep("location")}
          className="mt-5 text-sm font-medium text-brand-forest transition-colors hover:text-brand-700"
        >
          ← {t("changeLocation")}
        </button>
      </div>
    );
  }

  return (
    <div style={{ animation: "fadeUp 0.35s ease-out both" }}>
      <div className="mb-5">
        <button
          type="button"
          onClick={() => setStep("location")}
          className="text-sm font-medium text-brand-forest transition-colors hover:text-brand-700"
        >
          ← {t("changeLocation")}
        </button>
        <h2 id={headingId} className="mt-3 font-serif text-2xl text-stone-900 sm:text-3xl">
          {directory.locationName}
        </h2>
        <p className="mt-1 text-sm text-stone-500">{directory.address}</p>
      </div>

      {/* Same component /book renders — one booking flow, two mounts. */}
      <BookingFlow
        locationId={directory.locationId}
        timezone={directory.timezone}
        practitioners={directory.practitioners}
        services={directory.services}
        onBusyChange={onBusyChange}
      />
    </div>
  );
}
