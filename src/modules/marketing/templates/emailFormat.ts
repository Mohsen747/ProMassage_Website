import type { EmailLocale } from "@/modules/marketing/types/email";

// Locale-aware date and money formatting for email bodies. Every instant is
// shown in the CLINIC's timezone, never the server's.
//
// Persian uses the Gregorian calendar with Persian digits (`-u-ca-gregory`) so
// the date matches the booking page; drop the extension to switch to the
// Solar Hijri calendar if the business prefers it.

const INTL_LOCALE: Record<EmailLocale, string> = {
  en: "en-CA",
  fr: "fr-CA",
  fa: "fa-IR-u-ca-gregory",
};

/** "Monday, December 7, 2026, 10:00 a.m." in the given locale and zone. */
export function formatEmailDateTime(instant: Date, timezone: string, locale: EmailLocale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone: timezone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(instant);
}

/** Integer cents → "$110.00" / "110,00 $" / Persian digits. */
export function formatEmailPrice(amountCents: number, currency: string, locale: EmailLocale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], { style: "currency", currency }).format(
    amountCents / 100
  );
}
