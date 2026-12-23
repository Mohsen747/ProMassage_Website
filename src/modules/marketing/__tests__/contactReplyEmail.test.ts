import { describe, it, expect, vi, beforeEach } from "vitest";

// Admin reply email: localized chrome, escaped body with line breaks kept,
// and Reply-To pointing at the clinic inbox.

vi.mock("@/modules/marketing/server/email/resendClient", () => ({ sendEmail: vi.fn() }));

import { sendEmail } from "@/modules/marketing/server/email/resendClient";
import { CONTACT_REPLY_TO_EMAIL } from "@/modules/marketing/server/email/emailConfig";
import { renderContactReply } from "@/modules/marketing/templates/contactEmails";
import { sendContactReply } from "@/modules/marketing/services/emailService";
import type { EmailLocale } from "@/modules/marketing/types/email";

const LOCALES: EmailLocale[] = ["en", "fr", "fa"];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(sendEmail).mockResolvedValue({ id: "email_1" });
});

describe("renderContactReply", () => {
  it.each(LOCALES)("renders a subject and the admin's text in %s", (locale) => {
    const email = renderContactReply({ name: "Ada", locale, replyText: "Line one\nLine two" });

    expect(email.subject.length).toBeGreaterThan(0);
    expect(email.html).toContain("Line one\nLine two");
    expect(email.html).toContain("white-space:pre-wrap");
  });

  it("is right-to-left in Persian", () => {
    expect(renderContactReply({ name: "Ada", locale: "fa", replyText: "سلام" }).html).toContain('dir="rtl"');
  });

  it("escapes the admin's text and the sender's name", () => {
    const email = renderContactReply({ name: "<b>Ada</b>", locale: "en", replyText: "<script>x</script>" });

    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<b>Ada</b>");
    expect(email.html).toContain("&lt;script&gt;");
  });
});

describe("sendContactReply", () => {
  it("sends with the conversation's Reply-To and a BCC to the clinic inbox", async () => {
    const result = await sendContactReply({
      to: "ada@example.test",
      replyTo: "reply+abc@reply.promassages.ca",
      name: "Ada",
      locale: "en",
      replyText: "Hi",
    });

    expect(CONTACT_REPLY_TO_EMAIL).toBe("promassageac@gmail.com");
    expect(sendEmail).toHaveBeenCalledWith(
      "ada@example.test",
      expect.objectContaining({ subject: expect.any(String) }),
      { replyTo: "reply+abc@reply.promassages.ca", bcc: "promassageac@gmail.com" }
    );
    expect(result).toEqual({ id: "email_1" });
  });

  it("lets a provider failure reach the caller", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("Resend send failed"));

    await expect(
      sendContactReply({ to: "ada@example.test", replyTo: "x@y.test", name: "Ada", locale: "en", replyText: "Hi" })
    ).rejects.toThrow();
  });
});
