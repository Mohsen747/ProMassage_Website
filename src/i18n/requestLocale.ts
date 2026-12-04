import { getLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";

/**
 * The locale of the current request (page or server action), narrowed to a
 * supported one. Never throws: outside a request scope, or for an unknown
 * value, it falls back to the default locale — used for email language, where
 * "English" is always a safe answer.
 */
export async function getRequestLocaleSafe(): Promise<AppLocale> {
  try {
    const locale = await getLocale();
    return routing.locales.find((supported) => supported === locale) ?? routing.defaultLocale;
  } catch {
    return routing.defaultLocale;
  }
}
