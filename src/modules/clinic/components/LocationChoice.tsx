"use client";

import { useTranslations } from "next-intl";
import LtrText from "@/components/ui/LtrText";

interface LocationChoiceProps {
  headingId: string;
  onChooseKirkland: () => void;
  onChooseHymus: () => void;
}

// Step 1 of the booking sheet: which clinic. This step is part of the site's
// translated marketing surface, so its copy goes through next-intl (en/fr/fa).
// Step 2 (the booking flow itself) stays English-only, matching /book.

const cardClass =
  "group flex w-full items-start gap-4 rounded-xl border border-stone-200 bg-white p-5 text-start shadow-sm transition-all duration-200 ease-out hover:border-brand-600 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2";

function PinIcon() {
  return (
    <span
      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 transition-colors group-hover:bg-brand-200"
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path
          d="M12 21s7-5.686 7-11a7 7 0 1 0-14 0c0 5.314 7 11 7 11z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="10" r="2.5" />
      </svg>
    </span>
  );
}

export default function LocationChoice({
  headingId,
  onChooseKirkland,
  onChooseHymus,
}: LocationChoiceProps) {
  const t = useTranslations("bookingSheet");

  return (
    <div style={{ animation: "fadeUp 0.35s ease-out both" }}>
      <h2 id={headingId} className="font-serif text-2xl text-stone-900 sm:text-3xl">
        {t("title")}
      </h2>
      <p className="mt-2 text-sm text-stone-600">{t("subtitle")}</p>

      <div className="mt-6 space-y-3">
        <button type="button" onClick={onChooseHymus} className={cardClass}>
          <PinIcon />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold text-stone-900">{t("hymusName")}</span>
            <span className="mt-1 block text-sm text-stone-500">
              <LtrText>{t("hymusAddress")}</LtrText>
            </span>
            <span className="mt-2 block text-xs font-medium text-brand-700">{t("hymusNote")}</span>
          </span>
        </button>

        <button type="button" onClick={onChooseKirkland} className={cardClass}>
          <PinIcon />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold text-stone-900">{t("kirklandName")}</span>
            <span className="mt-1 block text-sm text-stone-500">
              <LtrText>{t("kirklandAddress")}</LtrText>
            </span>
            <span className="mt-2 block text-xs font-medium text-stone-500">
              {t("kirklandNote")}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
