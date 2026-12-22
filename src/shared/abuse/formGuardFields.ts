// Field names the public forms add to every submission so the server can tell
// a person from a script (see docs/abuse-protection.md). Client-safe: no server
// imports, so both the form hook and the server guard read the same names.

/** Error code of every refused public submission (same for every rule). */
export const SUBMISSION_REJECTED = "SUBMISSION_REJECTED";

/** Hidden "trap" input. People never see it; naive bots fill every input. */
export const HONEYPOT_FIELD = "hp_website";

/** Milliseconds between the form appearing and the submit click, measured in the browser. */
export const ELAPSED_FIELD = "formElapsedMs";

export interface FormGuardFields {
  [HONEYPOT_FIELD]: string;
  [ELAPSED_FIELD]: number;
}
