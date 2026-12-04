import { headers } from "next/headers";

// The caller's IP for rate limiting. On Vercel the platform sets
// `x-forwarded-for` (first entry = the client) and `x-real-ip`; a client cannot
// spoof the first entry there because the edge overwrites the header. Behind
// another proxy, check that it does the same before trusting these.
//
// Returns null outside a request or when no header is present.

export function getClientIp(): string | null {
  try {
    const list = headers();
    const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
    return list.get("x-real-ip")?.trim() || null;
  } catch {
    return null;
  }
}
