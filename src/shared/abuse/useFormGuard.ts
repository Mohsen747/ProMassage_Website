"use client";

import { useCallback, useEffect, useRef } from "react";
import { ELAPSED_FIELD, HONEYPOT_FIELD, type FormGuardFields } from "@/shared/abuse/formGuardFields";

// Client half of the public-form guard: remembers when the form appeared and
// reads the hidden honeypot input. Spread `guardFields()` into the action input.

export function useFormGuard() {
  const honeypotRef = useRef<HTMLInputElement>(null);
  const shownAt = useRef<number | null>(null);

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const guardFields = useCallback(
    (): FormGuardFields => ({
      [HONEYPOT_FIELD]: honeypotRef.current?.value ?? "",
      [ELAPSED_FIELD]: shownAt.current === null ? 0 : Date.now() - shownAt.current,
    }),
    []
  );

  return { honeypotRef, guardFields };
}
