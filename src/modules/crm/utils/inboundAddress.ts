// Parses the addresses on an inbound email. Pure.

const TOKEN_PATTERN = /^reply\+([0-9a-f]{32})@(.+)$/i;

/** "Ada Lovelace <Ada@Example.test>" → { email: "ada@example.test", name: "Ada Lovelace" } */
export function parseMailbox(raw: string): { email: string; name: string | null } {
  const match = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (match) {
    const name = match[1].trim();
    return { email: match[2].trim().toLowerCase(), name: name || null };
  }
  return { email: raw.trim().toLowerCase(), name: null };
}

/**
 * The conversation token from the first recipient of the form
 * reply+<token>@<inboundDomain>. Addresses on any other domain are ignored, so
 * a token cannot be smuggled in through an unrelated recipient.
 */
export function findReplyToken(recipients: readonly string[], inboundDomain: string): string | null {
  const domain = inboundDomain.toLowerCase();
  for (const recipient of recipients) {
    const match = parseMailbox(recipient).email.match(TOKEN_PATTERN);
    if (match && match[2] === domain) return match[1].toLowerCase();
  }
  return null;
}
