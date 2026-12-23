// Mailbox date labels in the clinic's timezone. Pure (now is injectable).

const CLINIC_TIMEZONE = "America/Toronto";

const timeFormat = new Intl.DateTimeFormat("en-CA", { hour: "numeric", minute: "2-digit", timeZone: CLINIC_TIMEZONE });
const dayFormat = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: CLINIC_TIMEZONE });
const fullDayFormat = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "short", day: "numeric", timeZone: CLINIC_TIMEZONE });
const dateTimeFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: CLINIC_TIMEZONE });
const dayKey = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: CLINIC_TIMEZONE });

/** List label: time for today, "Dec 3" this year, full date before. */
export function formatListDate(date: Date, now: Date = new Date()): string {
  if (dayKey.format(date) === dayKey.format(now)) return timeFormat.format(date);
  const sameYear = dayKey.format(date).slice(0, 4) === dayKey.format(now).slice(0, 4);
  return sameYear ? dayFormat.format(date) : fullDayFormat.format(date);
}

/** Thread label, e.g. "Dec 3, 2026, 2:15 p.m.". */
export function formatThreadDate(date: Date): string {
  return dateTimeFormat.format(date);
}
