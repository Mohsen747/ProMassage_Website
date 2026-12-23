"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import BottomSheet from "@/components/ui/BottomSheet";
import BookingSheetContent from "@/modules/clinic/components/BookingSheetContent";
import { isPointeClaireBookingEnabled } from "@/config/booking";

// One booking sheet for the whole site, mounted once in the locale layout.
// Every "Book Now" trigger — navbar, hero, footer, service cards, page CTAs —
// opens this same instance instead of each rendering its own.

interface BookingSheetValue {
  open: () => void;
}

const BookingSheetContext = createContext<BookingSheetValue | null>(null);

/** Opens the site-wide booking sheet. Throws if used outside the provider. */
export function useBookingSheet(): BookingSheetValue {
  const value = useContext(BookingSheetContext);
  if (!value) {
    throw new Error("useBookingSheet must be used inside <BookingSheetProvider>");
  }
  return value;
}

const HEADING_ID = "booking-sheet-heading";

export default function BookingSheetProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("bookingSheet");
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  // True while a booking is being submitted. A ref because `close` is handed to
  // the sheet's Escape/backdrop handlers and must read the current value without
  // being re-created on every keystroke.
  const busyRef = useRef(false);

  const open = useCallback(() => setIsOpen(true), []);

  const close = useCallback(() => {
    // Never yank the panel away mid-submit — the request is already in flight
    // and the flow is about to navigate to the confirmation page.
    if (busyRef.current) return;
    setIsOpen(false);
  }, []);

  const setBusy = useCallback((busy: boolean) => {
    busyRef.current = busy;
  }, []);

  // A successful booking navigates to /book/confirmation/[code]. Close on any
  // route change so the sheet never lingers over the page underneath it.
  useEffect(() => {
    busyRef.current = false;
    setIsOpen(false);
  }, [pathname]);

  return (
    <BookingSheetContext.Provider value={{ open }}>
      {children}
      {/* Not mounted while on-site booking is off: Book Now links to JaneApp. */}
      {isPointeClaireBookingEnabled() ? (
        <BottomSheet
          open={isOpen}
          onClose={close}
          labelledBy={HEADING_ID}
          closeLabel={t("close")}
        >
          <BookingSheetContent
            headingId={HEADING_ID}
            open={isOpen}
            onClose={close}
            onBusyChange={setBusy}
          />
        </BottomSheet>
      ) : null}
    </BookingSheetContext.Provider>
  );
}
