/**
 * Canonical site origin for metadata, sitemap, and robots.
 * Set NEXT_PUBLIC_SITE_URL in Vercel (e.g. https://www.promassages.ca) if it differs.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    return raw.replace(/\/+$/, "");
  }
  return "https://www.promassages.ca";
}

/**
 * Absolute URL for a site path in one locale, following the routing rule
 * `localePrefix: "as-needed"`: the default locale has no prefix ("/book"),
 * others do ("/fa/book"). Used for links inside emails.
 */
export function getLocalizedSiteUrl(path: string, locale: string, defaultLocale = "en"): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return `${getSiteUrl()}${prefix}${cleanPath}`;
}
