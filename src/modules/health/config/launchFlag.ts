// Launch guard for the public health form (see docs/health-form-launch-checklist.md).
//
//   HEALTH_FORM_ENABLED=true   form, submissions and QR codes are live
//   HEALTH_FORM_ENABLED=false  "coming soon" page; submissions refused; no QR codes
//   unset                      off everywhere except `next dev`
//
// So a production (or preview) deployment stays closed until someone sets the
// flag to "true" on purpose, after the checklist is done.

interface LaunchEnv {
  HEALTH_FORM_ENABLED?: string;
  NODE_ENV?: string;
}

export function isHealthFormEnabled(env: LaunchEnv = process.env): boolean {
  const flag = env.HEALTH_FORM_ENABLED?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return env.NODE_ENV === "development";
}
