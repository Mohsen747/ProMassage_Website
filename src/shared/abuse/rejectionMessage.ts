import { getTranslations } from "next-intl/server";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";

// The one neutral message every refused submission gets, in the page language
// (messages: `formGuard.rejected`). It never says which rule refused it.

const FALLBACK =
  "We couldn't send this right now. Please wait a few minutes and try again, or call the clinic.";

export async function getRejectionMessage(): Promise<string> {
  try {
    const locale = await getRequestLocaleSafe();
    const t = await getTranslations({ locale, namespace: "formGuard" });
    return t("rejected");
  } catch {
    return FALLBACK;
  }
}
