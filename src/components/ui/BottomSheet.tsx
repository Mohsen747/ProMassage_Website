"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";

// Generic bottom sheet: a panel that slides up from the bottom edge over a
// dimmed backdrop. Knows nothing about booking — any feature can mount one.
//
// Motion follows the Navbar's mobile drawer (transform + opacity transitions,
// 300ms ease-out, body scroll locked while open), with the axis swapped from X
// to Y. It deliberately does NOT copy that drawer's accessibility gaps: this
// component traps focus, closes on Escape, and returns focus to whatever opened
// it. Retrofitting the drawer is a separate job.

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** Id of the element naming the sheet, for `aria-labelledby`. */
  labelledBy: string;
  /** Accessible name for the close button (translated by the caller). */
  closeLabel: string;
  children: ReactNode;
}

/** Tabbable descendants, in DOM order. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function BottomSheet({
  open,
  onClose,
  labelledBy,
  closeLabel,
  children,
}: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Whatever had focus when the sheet opened, so it can be restored on close.
  const triggerRef = useRef<HTMLElement | null>(null);

  const focusableIn = useCallback((panel: HTMLElement): HTMLElement[] => {
    return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (element) => element.offsetParent !== null || element === document.activeElement
    );
  }, []);

  // Remember the trigger and move focus into the panel.
  useEffect(() => {
    if (!open) return;

    triggerRef.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // Wait a frame so the panel is painted (and its children mounted) first.
    const frame = requestAnimationFrame(() => {
      if (!panel) return;
      const [first] = focusableIn(panel);
      (first ?? panel).focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [open, focusableIn]);

  // Return focus to the trigger on close. Separate from the effect above so it
  // runs on the open → closed edge, not on every dependency change.
  useEffect(() => {
    if (open) return;
    const trigger = triggerRef.current;
    triggerRef.current = null;
    // Only restore if the trigger is still in the document.
    if (trigger && document.contains(trigger)) trigger.focus();
  }, [open]);

  // Escape closes; Tab is confined to the panel.
  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = focusableIn(panel);
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open, onClose, focusableIn]);

  // Lock body scroll, matching the Navbar drawer's save/restore approach.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <div
        className={`fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm transition-opacity duration-300 ease-out motion-reduce:transition-none ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden
        onClick={onClose}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal={open}
        aria-hidden={!open}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`fixed inset-x-0 bottom-0 z-[71] flex max-h-[92dvh] flex-col rounded-t-3xl border-t border-stone-200 bg-brand-50 shadow-2xl shadow-black/20 transition-transform duration-300 ease-out focus:outline-none motion-reduce:transition-none sm:mx-auto sm:max-w-2xl sm:rounded-t-3xl ${
          open ? "translate-y-0" : "pointer-events-none translate-y-full"
        }`}
      >
        {/* Grab handle — visual affordance that this panel came from the bottom. */}
        <div className="flex shrink-0 justify-center pt-3" aria-hidden>
          <span className="h-1.5 w-10 rounded-full bg-stone-300" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="absolute end-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
          </svg>
        </button>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-4 sm:px-8">
          {children}
        </div>
      </div>
    </>
  );
}
