import { NextResponse } from "next/server";
import {
  INBOUND_HTTP_STATUS,
  handleInboundWebhook,
} from "@/modules/crm/services/inboundEmailService";

// Resend `email.received` webhook: https://www.promassages.ca/api/email/inbound
// Public by necessity; the Svix signature check in the service is the gate.
// Excluded from the auth/i18n middleware by its matcher (no /api paths).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  // Raw text: the signature covers the exact bytes, so never re-serialize.
  const payload = await request.text();
  const outcome = await handleInboundWebhook(payload, {
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signature: request.headers.get("svix-signature"),
  });
  return NextResponse.json({ outcome }, { status: INBOUND_HTTP_STATUS[outcome] });
}
