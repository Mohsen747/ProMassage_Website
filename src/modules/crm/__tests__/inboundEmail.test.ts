import { describe, it, expect, vi, beforeEach } from "vitest";

// Resend inbound webhook: nothing happens before the signature is verified,
// replies join the right conversation, retries are stored once, and a copy is
// forwarded to the clinic inbox.

vi.mock("@/modules/marketing/services/emailService", () => ({
  verifyInboundWebhook: vi.fn(),
  fetchReceivedEmail: vi.fn(),
  forwardReceivedEmailCopy: vi.fn(),
}));
vi.mock("@/modules/crm/repositories/contactMessageRepository", () => ({
  findContactMessageByReplyToken: vi.fn(),
  findLatestBySenderEmail: vi.fn(),
}));
vi.mock("@/modules/crm/repositories/mailboxRepository", () => ({
  inboundExists: vi.fn(),
  addInboundReply: vi.fn(),
  createThreadFromInbound: vi.fn(),
}));

import * as emailService from "@/modules/marketing/services/emailService";
import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as mailboxRepository from "@/modules/crm/repositories/mailboxRepository";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import type { ReceivedEmail } from "@/modules/marketing/types/email";
import { handleInboundWebhook, INBOUND_HTTP_STATUS } from "@/modules/crm/services/inboundEmailService";
import { POST } from "@/app/api/email/inbound/route";

const TOKEN = "0123456789abcdef0123456789abcdef";
const SIGNATURE = { id: "msg_svix", timestamp: "1766400000", signature: "v1,abc" };
const PAYLOAD = '{"type":"email.received"}';

const THREAD = { id: "thread_1" } as ContactMessage;

const EMAIL: ReceivedEmail = {
  id: "inbound_1",
  from: "Ada Lovelace <Ada@Example.test>",
  to: [`reply+${TOKEN}@reply.promassages.ca`],
  receivedFor: [`reply+${TOKEN}@reply.promassages.ca`],
  subject: "Re: Reply to your message",
  text: "Thanks!\n\nOn Mon, ProMassage wrote:\n> Hi",
  html: null,
  createdAt: new Date("2026-12-22T15:00:00Z"),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("RESEND_WEBHOOK_SECRET", "whsec_test");
  vi.stubEnv("INBOUND_REPLY_DOMAIN", "reply.promassages.ca");
  vi.mocked(emailService.verifyInboundWebhook).mockReturnValue({
    type: "email.received",
    emailId: "inbound_1",
    to: EMAIL.to,
    receivedFor: EMAIL.receivedFor,
  });
  vi.mocked(emailService.fetchReceivedEmail).mockResolvedValue(EMAIL);
  vi.mocked(emailService.forwardReceivedEmailCopy).mockResolvedValue("sent");
  vi.mocked(mailboxRepository.inboundExists).mockResolvedValue(false);
  vi.mocked(contactMessageRepository.findContactMessageByReplyToken).mockResolvedValue(THREAD);
  vi.mocked(contactMessageRepository.findLatestBySenderEmail).mockResolvedValue(null);
});

describe("handleInboundWebhook", () => {
  it("attaches a reply to its conversation by token and forwards a copy", async () => {
    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("stored");

    expect(emailService.verifyInboundWebhook).toHaveBeenCalledWith(PAYLOAD, SIGNATURE, "whsec_test");
    expect(contactMessageRepository.findContactMessageByReplyToken).toHaveBeenCalledWith(TOKEN);
    expect(mailboxRepository.addInboundReply).toHaveBeenCalledWith({
      contactMessageId: "thread_1",
      providerEmailId: "inbound_1",
      fromEmail: "ada@example.test",
      fromName: "Ada Lovelace",
      subject: "Re: Reply to your message",
      text: EMAIL.text,
      receivedAt: EMAIL.createdAt,
    });
    expect(emailService.forwardReceivedEmailCopy).toHaveBeenCalledWith("inbound_1");
  });

  it("does nothing at all when the signature is invalid", async () => {
    vi.mocked(emailService.verifyInboundWebhook).mockImplementation(() => {
      throw new Error("bad signature");
    });

    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("invalid_signature");
    expect(emailService.fetchReceivedEmail).not.toHaveBeenCalled();
    expect(mailboxRepository.addInboundReply).not.toHaveBeenCalled();
  });

  it("rejects requests without signature headers", async () => {
    expect(await handleInboundWebhook(PAYLOAD, { ...SIGNATURE, signature: null })).toBe("bad_request");
    expect(emailService.verifyInboundWebhook).not.toHaveBeenCalled();
  });

  it("refuses to run when the secret or the domain is not configured", async () => {
    vi.stubEnv("RESEND_WEBHOOK_SECRET", "");
    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("not_configured");
    expect(emailService.verifyInboundWebhook).not.toHaveBeenCalled();
  });

  it("ignores other event types", async () => {
    vi.mocked(emailService.verifyInboundWebhook).mockReturnValue({ type: "email.delivered" });
    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("ignored_event");
    expect(emailService.fetchReceivedEmail).not.toHaveBeenCalled();
  });

  it("stores a retried webhook only once", async () => {
    vi.mocked(mailboxRepository.inboundExists).mockResolvedValue(true);
    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("duplicate");
    expect(emailService.fetchReceivedEmail).not.toHaveBeenCalled();
    expect(emailService.forwardReceivedEmailCopy).not.toHaveBeenCalled();
  });

  it("treats a concurrent duplicate insert as already stored", async () => {
    vi.mocked(mailboxRepository.addInboundReply).mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));
    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("duplicate");
  });

  it("falls back to the sender's latest conversation when there is no token", async () => {
    vi.mocked(emailService.fetchReceivedEmail).mockResolvedValue({ ...EMAIL, to: ["hello@reply.promassages.ca"], receivedFor: [] });
    vi.mocked(emailService.verifyInboundWebhook).mockReturnValue({
      type: "email.received",
      emailId: "inbound_1",
      to: [],
      receivedFor: [],
    });
    vi.mocked(contactMessageRepository.findLatestBySenderEmail).mockResolvedValue({ id: "thread_2" } as ContactMessage);

    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("stored");
    expect(contactMessageRepository.findContactMessageByReplyToken).not.toHaveBeenCalled();
    expect(contactMessageRepository.findLatestBySenderEmail).toHaveBeenCalledWith("ada@example.test");
    expect(mailboxRepository.addInboundReply).toHaveBeenCalledWith(expect.objectContaining({ contactMessageId: "thread_2" }));
  });

  it("ignores a token on a different domain", async () => {
    const foreign = [`reply+${TOKEN}@evil.test`];
    vi.mocked(emailService.verifyInboundWebhook).mockReturnValue({ type: "email.received", emailId: "inbound_1", to: foreign, receivedFor: foreign });
    vi.mocked(emailService.fetchReceivedEmail).mockResolvedValue({ ...EMAIL, to: foreign, receivedFor: foreign });

    await handleInboundWebhook(PAYLOAD, SIGNATURE);
    expect(contactMessageRepository.findContactMessageByReplyToken).not.toHaveBeenCalled();
  });

  it("starts a new conversation for an email that matches nothing", async () => {
    vi.mocked(contactMessageRepository.findContactMessageByReplyToken).mockResolvedValue(null);

    expect(await handleInboundWebhook(PAYLOAD, SIGNATURE)).toBe("new_thread");
    expect(mailboxRepository.createThreadFromInbound).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ada Lovelace",
        email: "ada@example.test",
        replyToken: expect.stringMatching(/^[0-9a-f]{32}$/),
      })
    );
    expect(emailService.forwardReceivedEmailCopy).toHaveBeenCalled();
  });

  it("uses the HTML part as plain text when there is no text part", async () => {
    vi.mocked(emailService.fetchReceivedEmail).mockResolvedValue({ ...EMAIL, text: null, html: "<p>Hello &amp; thanks</p><script>x()</script>" });

    await handleInboundWebhook(PAYLOAD, SIGNATURE);
    expect(mailboxRepository.addInboundReply).toHaveBeenCalledWith(expect.objectContaining({ text: "Hello & thanks" }));
  });

  it("asks Resend to retry when fetching the email fails", async () => {
    vi.mocked(emailService.fetchReceivedEmail).mockRejectedValue(new Error("provider down"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const outcome = await handleInboundWebhook(PAYLOAD, SIGNATURE);
    expect(outcome).toBe("failed");
    expect(INBOUND_HTTP_STATUS[outcome]).toBe(500);
    errorLog.mockRestore();
  });
});

describe("POST /api/email/inbound", () => {
  it("passes the raw body and Svix headers to the handler and maps the status", async () => {
    vi.mocked(emailService.verifyInboundWebhook).mockImplementation(() => {
      throw new Error("bad signature");
    });
    const request = new Request("https://www.promassages.ca/api/email/inbound", {
      method: "POST",
      body: PAYLOAD,
      headers: { "svix-id": "msg_svix", "svix-timestamp": "1766400000", "svix-signature": "v1,abc" },
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(emailService.verifyInboundWebhook).toHaveBeenCalledWith(PAYLOAD, SIGNATURE, "whsec_test");
  });
});
