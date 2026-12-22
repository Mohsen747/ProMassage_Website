import type { EmailLocale } from "@/modules/marketing/types/email";

// Shared HTML shell for every transactional email: brand eyebrow, heading,
// body blocks, an optional button, and a footer. Pure string rendering with
// inline styles (email clients ignore stylesheets). Persian renders RTL.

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

export function renderEmailLayout({ locale, eyebrow, heading, blocks, button, footer }: EmailLayoutArgs): string {
  const dir = locale === "fa" ? "rtl" : "ltr";
  const align = dir === "rtl" ? "right" : "left";
  const buttonHtml = button
    ? `<p style="margin:8px 0 24px;"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#4E6F5C;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-weight:600;">${escapeHtml(button.label)}</a></p>
    <p style="margin:0 0 24px;word-break:break-all;font-size:12px;color:#4E6F5C;" dir="ltr">${escapeHtml(button.url)}</p>`
    : "";

  return `
  <div dir="${dir}" lang="${locale}" style="font-family:${FONT_STACK};max-width:560px;margin:0 auto;padding:24px;color:#1c1917;text-align:${align};">
    <p style="font-size:12px;letter-spacing:0.15em;text-transform:uppercase;color:#50766d;font-weight:600;margin:0 0 16px;">${escapeHtml(eyebrow)}</p>
    <h1 style="font-size:22px;margin:0 0 16px;color:#1a221c;">${escapeHtml(heading)}</h1>
    ${blocks.join("\n    ")}
    ${buttonHtml}
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e7e5e4;line-height:1.6;font-size:12px;color:#78716c;">${escapeHtml(footer)}</p>
  </div>`;
}
