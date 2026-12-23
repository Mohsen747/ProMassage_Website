"use client";

import type { ReactNode } from "react";
import Button, { type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { useBookingSheet } from "@/components/booking/BookingSheetProvider";
import { isPointeClaireBookingEnabled } from "@/config/booking";
import { siteConfig } from "@/config/site";

// Drop-in replacement for the `<Button href={siteConfig.ctas.bookingUrl}>` that
// used to sit at every "Book Now" call site. Same props, same rendering — only
// the click behaviour changes: instead of navigating straight to JaneApp, it
// opens the booking sheet, where the visitor picks a location first.
//
// JaneApp is still where Kirkland goes; that choice just moved one step later
// (see BookingSheetContent).
//
// While on-site booking is switched off (config/booking.ts) the button is a
// plain link to the Kirkland JaneApp page instead, opening in a new tab exactly
// like the Kirkland choice in the sheet did, and no chooser is shown.

interface BookNowButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  fullWidth?: boolean;
  /**
   * Render a bare `<button>` carrying only `className`, for the call sites that
   * were plain styled anchors rather than `Button`s (the footer text link and
   * the whole-card service listing). Keeps their existing look untouched.
   */
  unstyled?: boolean;
  /** Passed through when `unstyled` — the card listing needs its own label. */
  ariaLabel?: string;
  /**
   * Runs before the sheet opens. The navbar's mobile drawer uses it to close
   * itself first, so the drawer is not left sitting behind the sheet.
   */
  onClickBefore?: () => void;
}

export default function BookNowButton({
  children,
  variant,
  size,
  className,
  fullWidth,
  unstyled = false,
  ariaLabel,
  onClickBefore,
}: BookNowButtonProps) {
  const { open } = useBookingSheet();

  if (!isPointeClaireBookingEnabled()) {
    const janeAppUrl = siteConfig.ctas.bookingUrl;
    if (unstyled) {
      return (
        <a
          href={janeAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClickBefore}
          className={className}
          aria-label={ariaLabel}
        >
          {children}
        </a>
      );
    }
    return (
      <Button
        href={janeAppUrl}
        target="_blank"
        variant={variant}
        size={size}
        className={className}
        fullWidth={fullWidth}
        onClick={onClickBefore}
      >
        {children}
      </Button>
    );
  }

  const handleClick = (): void => {
    onClickBefore?.();
    open();
  };

  if (unstyled) {
    return (
      <button type="button" onClick={handleClick} className={className} aria-label={ariaLabel}>
        {children}
      </button>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      fullWidth={fullWidth}
      onClick={handleClick}
    >
      {children}
    </Button>
  );
}
