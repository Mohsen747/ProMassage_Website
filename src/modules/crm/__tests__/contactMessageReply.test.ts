import { describe, it, expect, vi, beforeEach } from "vitest";

// Admin reply to a contact message: admin-only, validated, and recorded only
// after the email provider accepted the send.

vi.mock("@/modules/crm/repositories/contactMessageRepository", () => ({
  findContactMessageById: vi.fn(),
  setReplyTokenIfMissing: vi.fn(),
  recordReply: vi.fn(),
}));
vi.mock("@/modules/marketing/services/emailService", () => ({
  canSendEmail: vi.fn(),
  sendContactReply: vi.fn(),
}));
vi.mock("@/i18n/requestLocale", () => ({ getRequestLocaleSafe: vi.fn() }));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as emailService from "@/modules/marketing/services/emailService";
import { requireRole } from "@/shared/auth/session";
import { revalidatePath } from "next/cache";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import type { SessionUser } from "@/shared/auth/types";
import { replyToContactMessageAction } from "@/modules/crm/server/actions/contactActions";

const MESSAGE: ContactMessage = {
  id: "msg_1",
  name: "Ada Lovelace",
  email: "ada@example.test",
  phone: "514-555-0100",
  message: "Do you offer gift cards?",
  status: "new",
  createdAt: new Date(0),
  replyToken: "0123456789abcdef0123456789abcdef",
  starredAt: null,
  trashedAt: null,
  replies: [],
  inboundReplies: [],
  draft: null,
};

const ADMIN = { id: "admin_1", role: "admin" } as SessionUser;
const INPUT = { messageId: "msg_1", body: "Yes, at the front desk.", locale: "fr" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("INBOUND_REPLY_DOMAIN", "reply.promassages.ca");
  vi.mocked(requireRole).mockResolvedValue(ADMIN);
  vi.mocked(contactMessageRepository.findContactMessageById).mockResolvedValue(MESSAGE);
  vi.mocked(emailService.canSendEmail).mockReturnValue(true);
  vi.mocked(emailService.sendContactReply).mockResolvedValue({ id: "email_1" });
  vi.mocked(contactMessageRepository.recordReply).mockImplementation(async (data) => ({
    ...MESSAGE,
    status: "responded",
    replies: [{ id: "r1", body: data.body, locale: data.locale, sentAt: new Date(1) }],
  }));
});

describe("replyToContactMessageAction", () => {
  it("emails the sender, then stores the reply and marks the message responded", async () => {
    const result = await replyToContactMessageAction(INPUT);

    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(emailService.sendContactReply).toHaveBeenCalledWith({
      to: "ada@example.test",
      replyTo: "reply+0123456789abcdef0123456789abcdef@reply.promassages.ca",
      name: "Ada Lovelace",
      locale: "fr",
      replyText: "Yes, at the front desk.",
    });
    expect(contactMessageRepository.recordReply).toHaveBeenCalledWith({
      contactMessageId: "msg_1",
      body: "Yes, at the front desk.",
      locale: "fr",
      providerEmailId: "email_1",
      sentById: "admin_1",
    });
    expect(result.ok && result.data.status).toBe("responded");
    expect(revalidatePath).toHaveBeenCalledWith("/admin/messages", "layout");
  });

  it("gives a conversation from before the mailbox a token before replying", async () => {
    vi.mocked(contactMessageRepository.findContactMessageById).mockResolvedValue({ ...MESSAGE, replyToken: null });
    vi.mocked(contactMessageRepository.setReplyTokenIfMissing).mockResolvedValue("ffffffffffffffffffffffffffffffff");

    await replyToContactMessageAction(INPUT);

    expect(contactMessageRepository.setReplyTokenIfMissing).toHaveBeenCalledWith(
      "msg_1",
      expect.stringMatching(/^[0-9a-f]{32}$/)
    );
    expect(emailService.sendContactReply).toHaveBeenCalledWith(
      expect.objectContaining({ replyTo: "reply+ffffffffffffffffffffffffffffffff@reply.promassages.ca" })
    );
  });

  it("refuses non-admins before doing anything", async () => {
    vi.mocked(requireRole).mockRejectedValue(new Error("Insufficient permissions"));

    await expect(replyToContactMessageAction(INPUT)).rejects.toThrow();
    expect(emailService.sendContactReply).not.toHaveBeenCalled();
    expect(contactMessageRepository.recordReply).not.toHaveBeenCalled();
  });

  it("rejects an empty reply or an unknown language", async () => {
    const empty = await replyToContactMessageAction({ ...INPUT, body: "   " });
    const badLocale = await replyToContactMessageAction({ ...INPUT, locale: "de" });

    expect(empty).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    expect(badLocale).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    expect(emailService.sendContactReply).not.toHaveBeenCalled();
  });

  it("reports a missing message", async () => {
    vi.mocked(contactMessageRepository.findContactMessageById).mockResolvedValue(null);

    const result = await replyToContactMessageAction(INPUT);

    expect(result).toMatchObject({ ok: false, code: "CONTACT_MESSAGE_NOT_FOUND" });
  });

  it("does not try to send when email is not configured", async () => {
    vi.mocked(emailService.canSendEmail).mockReturnValue(false);

    const result = await replyToContactMessageAction(INPUT);

    expect(result).toMatchObject({ ok: false, code: "EMAIL_NOT_CONFIGURED" });
    expect(emailService.sendContactReply).not.toHaveBeenCalled();
  });

  it("records nothing when the provider rejects the email", async () => {
    vi.mocked(emailService.sendContactReply).mockRejectedValue(new Error("Resend send failed"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await replyToContactMessageAction(INPUT);

    expect(result).toMatchObject({ ok: false, code: "REPLY_NOT_SENT" });
    expect(contactMessageRepository.recordReply).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });
});
