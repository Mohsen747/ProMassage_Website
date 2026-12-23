// Splits a customer's email reply into what they wrote and the quoted history
// their mail app appended ("On … wrote:", "> …", "-----Original Message-----").
// Pure; the full text stays stored, this only decides what is shown first.

const QUOTE_HEADERS: readonly RegExp[] = [
  /^on\b.{0,200}\bwrote:\s*$/i,
  /^le\b.{0,200}\ba écrit\s*:\s*$/i,
  /^.{0,200}نوشت\s*:?\s*$/,
  /^-{2,}\s*original message\s*-{2,}\s*$/i,
  /^-{2,}\s*message d'origine\s*-{2,}\s*$/i,
  /^from:\s.*[@<].*$/i,
  /^de\s?:\s.*[@<].*$/i,
];

export interface SplitReply {
  body: string;
  quoted: string;
}

export function splitQuotedReply(text: string): SplitReply {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const cut = lines.findIndex((line, index) => {
    const trimmed = line.trim();
    if (index === 0) return false;
    if (QUOTE_HEADERS.some((pattern) => pattern.test(trimmed))) return true;
    // A run of ">" lines that continues to the end is quoted history.
    return trimmed.startsWith(">") && lines.slice(index).every((rest) => rest.trim() === "" || rest.trim().startsWith(">"));
  });

  if (cut === -1) return { body: text.trim(), quoted: "" };
  return {
    body: lines.slice(0, cut).join("\n").trim(),
    quoted: lines.slice(cut).join("\n").trim(),
  };
}

/** Minimal HTML → text for emails that arrive without a text part. */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
