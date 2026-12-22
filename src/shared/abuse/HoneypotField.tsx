import type { RefObject } from "react";
import { HONEYPOT_FIELD } from "@/shared/abuse/formGuardFields";

// Off-screen trap input for bots. Hidden from sight, from the keyboard (no tab
// stop) and from screen readers; autofill is discouraged. Place it inside the
// form and pass the ref from `useFormGuard`.

interface HoneypotFieldProps {
  inputRef: RefObject<HTMLInputElement>;
}

export default function HoneypotField({ inputRef }: HoneypotFieldProps) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label htmlFor={HONEYPOT_FIELD}>Leave this field empty</label>
      <input
        ref={inputRef}
        id={HONEYPOT_FIELD}
        name={HONEYPOT_FIELD}
        type="text"
        tabIndex={-1}
        autoComplete="off"
        defaultValue=""
      />
    </div>
  );
}
