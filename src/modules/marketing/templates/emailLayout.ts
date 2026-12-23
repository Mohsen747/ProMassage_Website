import type { EmailLocale } from "@/modules/marketing/types/email";
import { getSiteUrl } from "@/lib/siteUrl";

// Shared HTML shell for every transactional email: brand eyebrow, heading,
// body blocks, an optional button, and a footer. Pure string rendering with
// inline styles (email clients ignore stylesheets). Persian renders RTL.
// Branded: leaf logo + wordmark header, green accent rule, cream surround.

export interface EmailLayoutArgs {
  locale: EmailLocale;
  eyebrow: string;
  heading: string;
  /** Pre-escaped HTML blocks, each rendered as its own paragraph or table. */
  blocks: string[];
  button?: { label: string; url: string };
  footer: string;
}

const FONT_STACK = "-apple-system,Segoe UI,Roboto,Helvetica,Arial,Tahoma,sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** One escaped paragraph. */
export function paragraph(text: string): string {
  return `<p style="margin:0 0 16px;line-height:1.6;">${escapeHtml(text)}</p>`;
}

/** Escaped free text that keeps the writer's line breaks. */
export function preformattedText(text: string): string {
  return `<p style="margin:0 0 16px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(text)}</p>`;
}

/** A two-column label/value table, escaped. */
export function detailsTable(rows: Array<[string, string]>): string {
  const cells = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#57534e;font-size:13px;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:6px 0;font-size:14px;color:#1c1917;">${escapeHtml(value)}</td></tr>`
    )
    .join("");
  return `<table role="presentation" style="border-collapse:collapse;margin:0 0 20px;">${cells}</table>`;
}

/** Brand palette for email (inline styles only; mirrors tailwind.config.ts). */
const BRAND = {
  surface: "#EEF4EB",
  card: "#ffffff",
  ink: "#1a221c",
  forest: "#4E6F5C",
  spa: "#50766d",
  accent: "#06B13D",
  border: "#D8EED2",
  muted: "#78716c",
} as const;

/** Absolute logo URL: email clients cannot resolve relative paths. */
export const EMAIL_LOGO_PATH = "/email/promassage-leaf.png";

function logoUrl(): string {
  return `${getSiteUrl()}${EMAIL_LOGO_PATH}`;
}

export function renderEmailLayout({ locale, eyebrow, heading, blocks, button, footer }: EmailLayoutArgs): string {
  const dir = locale === "fa" ? "rtl" : "ltr";
  const align = dir === "rtl" ? "right" : "left";
  const buttonHtml = button
    ? `<p style="margin:8px 0 24px;"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:${BRAND.forest};color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">${escapeHtml(button.label)}</a></p>
          <p style="margin:0 0 24px;word-break:break-all;font-size:12px;color:${BRAND.forest};" dir="ltr">${escapeHtml(button.url)}</p>`
    : "";

  return `
  <div dir="${dir}" lang="${locale}" style="background:${BRAND.surface};padding:24px 12px;font-family:${FONT_STACK};color:#1c1917;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;border-collapse:collapse;background:${BRAND.card};border:1px solid ${BRAND.border};border-radius:12px;">
      <tr>
        <td style="padding:20px 24px 16px;border-bottom:3px solid ${BRAND.accent};text-align:${align};">
          <img src="${escapeHtml(logoUrl())}" width="40" height="38" alt="ProMassage" style="display:inline-block;vertical-align:middle;border:0;" />
          <span style="display:inline-block;vertical-align:middle;margin:0 10px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:${BRAND.ink};" dir="ltr">ProMassage</span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;text-align:${align};">
          <p style="font-size:12px;letter-spacing:0.15em;text-transform:uppercase;color:${BRAND.spa};font-weight:600;margin:0 0 16px;">${escapeHtml(eyebrow)}</p>
          <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:normal;margin:0 0 16px;color:${BRAND.ink};">${escapeHtml(heading)}</h1>
          ${blocks.join("\n          ")}
          ${buttonHtml}
          <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e7e5e4;line-height:1.6;font-size:12px;color:${BRAND.muted};">${escapeHtml(footer)}</p>
        </td>
      </tr>
    </table>
  </div>`;
}
