import { describe, it, expect, vi, beforeEach } from "vitest";

// Contact form: the message is persisted, then the sender gets an
// acknowledgement in the page language and the clinic gets a staff notice.
// Email outcomes never change the result of the submission.

vi.mock("@/modules/crm/repositories/contactMessageRepository", () => ({
  createContactMessage: vi.fn(),
}));
vi.mock("@/modules/marketing/services/emailService", () => ({
  sendContactAcknowledgement: vi.fn(),
  sendContactAdminNotice: vi.fn(),
}));
vi.mock("@/i18n/requestLocale", () => ({ getRequestLocaleSafe: vi.fn() }));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as emailService from "@/modules/marketing/services/emailService";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";
import { submitContactMessageAction } from "@/modules/crm/server/actions/contactActions";
import { publicFormLimiter } from "@/shared/abuse/publicAction";

// What a real browser adds to every public submission (see shared/abuse).
const HUMAN = { hp_website: "", formElapsedMs: 8000 };

const FORM = {
  name: "Ada Lovelace",
  email: "ada@example.test",
  phone: "514-555-0100",
  message: "Do you offer gift cards?",
};

const TOKEN = "0123456789abcdef0123456789abcdef";

const SAVED: ContactMessage = {
  id: "msg_1",
  ...FORM,
  status: "new",
  createdAt: new Date(0),
  replyToken: TOKEN,
  starredAt: null,
  trashedAt: null,
  replies: [],
  inboundReplies: [],
  draft: null,
};

beforeEach(() => {
  publicFormLimiter.reset();
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.mocked(contactMessageRepository.createContactMessage).mockResolvedValue(SAVED);
  vi.mocked(getRequestLocaleSafe).mockResolvedValue("fr");
  vi.mocked(emailService.sendContactAcknowledgement).mockResolvedValue("sent");
  vi.mocked(emailService.sendContactAdminNotice).mockResolvedValue("sent");
});

describe("submitContactMessageAction", () => {
  it("saves the message and sends both emails in the page language", async () => {
    const result = await submitContactMessageAction({ ...FORM, ...HUMAN });

    expect(result).toEqual({ ok: true, data: { id: "msg_1" } });
    // Each new conversation gets its own unguessable reply token.
    expect(contactMessageRepository.createContactMessage).toHaveBeenCalledWith(
      expect.objectContaining({ replyToken: expect.stringMatching(/^[0-9a-f]{32}$/) })
    );
    expect(emailService.sendContactAcknowledgement).toHaveBeenCalledWith({
      to: "ada@example.test",
      // Inbound email not configured in this test: falls back to the clinic inbox.
      replyTo: "promassageac@gmail.com",
      name: "Ada Lovelace",
      locale: "fr",
    });
    // The staff notice links to the admin panel; the message text never goes in an email.
    expect(emailService.sendContactAdminNotice).toHaveBeenCalledWith({
      name: FORM.name,
      email: FORM.email,
      phone: FORM.phone,
      adminUrl: expect.stringMatching(/\/admin\/messages$/),
    });
    expect(JSON.stringify(vi.mocked(emailService.sendContactAdminNotice).mock.calls[0][0])).not.toContain(
      FORM.message
    );
  });

  it("uses the conversation's inbound address as Reply-To once inbound email is set up", async () => {
    vi.stubEnv("INBOUND_REPLY_DOMAIN", "Reply.Promassages.ca");
    await submitContactMessageAction({ ...FORM, ...HUMAN });
    expect(emailService.sendContactAcknowledgement).toHaveBeenCalledWith(
      expect.objectContaining({ replyTo: `reply+${TOKEN}@reply.promassages.ca` })
    );
  });

  it("still succeeds when email is not configured", async () => {
    vi.mocked(emailService.sendContactAcknowledgement).mockResolvedValue("skipped_not_configured");
    vi.mocked(emailService.sendContactAdminNotice).mockResolvedValue("skipped_not_configured");
    expect((await submitContactMessageAction({ ...FORM, ...HUMAN })).ok).toBe(true);
  });

  it("rejects invalid input without saving or emailing", async () => {
    const result = await submitContactMessageAction({ ...HUMAN, ...FORM, email: "not-an-email" });
    expect(result).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    expect(contactMessageRepository.createContactMessage).not.toHaveBeenCalled();
    expect(emailService.sendContactAcknowledgement).not.toHaveBeenCalled();
  });

  it("does not email when saving fails", async () => {
    vi.mocked(contactMessageRepository.createContactMessage).mockRejectedValue(new Error("db down"));
    const result = await submitContactMessageAction({ ...FORM, ...HUMAN });
    expect(result).toMatchObject({ ok: false, code: "INTERNAL_ERROR" });
    expect(emailService.sendContactAdminNotice).not.toHaveBeenCalled();
  });
});
