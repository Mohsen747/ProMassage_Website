import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Best-effort delivery: never throws, skips cleanly without keys, and never
// logs a recipient address or any part of the body.

vi.mock("@/modules/marketing/server/email/resendClient", () => ({ sendEmail: vi.fn() }));

import { sendEmail } from "@/modules/marketing/server/email/resendClient";
import { deliverSafely } from "@/modules/marketing/services/safeDelivery";
import { getEmailConfigStatus } from "@/modules/marketing/server/email/emailConfig";

const CONTENT = { subject: "Secret subject", html: "<p>secret body with health info</p>" };
const RECIPIENT = "client@example.test";

function configure(values: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) vi.stubEnv(key, "");
    else vi.stubEnv(key, value);
  }
}

function loggedText(...spies: Array<ReturnType<typeof vi.spyOn>>): string {
  return spies.flatMap((spy) => spy.mock.calls.flat()).map(String).join(" ");
}

let warnSpy: ReturnType<typeof vi.spyOn>;
let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.resetAllMocks();
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  warnSpy.mockRestore();
  errorSpy.mockRestore();
});

describe("getEmailConfigStatus", () => {
  it("needs both the API key and the sender", () => {
    configure({ RESEND_API_KEY: "re_test", EMAIL_FROM: undefined, ADMIN_NOTIFICATION_EMAIL: undefined });
    expect(getEmailConfigStatus()).toEqual({ canSend: false, adminEmail: null });
    configure({ EMAIL_FROM: "ProMassage <no-reply@example.test>", ADMIN_NOTIFICATION_EMAIL: " admin@example.test " });
    expect(getEmailConfigStatus()).toEqual({ canSend: true, adminEmail: "admin@example.test" });
  });
});

describe("deliverSafely", () => {
  it("skips without sending when keys are missing", async () => {
    configure({ RESEND_API_KEY: undefined, EMAIL_FROM: undefined });
    const render = vi.fn(() => CONTENT);
    await expect(deliverSafely("test.label", RECIPIENT, render)).resolves.toBe("skipped_not_configured");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
  });

  it("skips when there is no recipient (e.g. admin inbox unset)", async () => {
    configure({ RESEND_API_KEY: "re_test", EMAIL_FROM: "x@example.test" });
    await expect(deliverSafely("test.label", null, () => CONTENT)).resolves.toBe("skipped_no_recipient");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends when configured", async () => {
    configure({ RESEND_API_KEY: "re_test", EMAIL_FROM: "x@example.test" });
    vi.mocked(sendEmail).mockResolvedValue({ id: "em_1" });
    await expect(deliverSafely("test.label", RECIPIENT, () => CONTENT)).resolves.toBe("sent");
    expect(sendEmail).toHaveBeenCalledWith(RECIPIENT, CONTENT, {});
  });

  it("turns a provider error into 'failed' without throwing or leaking details", async () => {
    configure({ RESEND_API_KEY: "re_test", EMAIL_FROM: "x@example.test" });
    vi.mocked(sendEmail).mockRejectedValue(new Error(`Resend send failed for ${RECIPIENT}`));
    await expect(deliverSafely("test.label", RECIPIENT, () => CONTENT)).resolves.toBe("failed");

    const logs = loggedText(warnSpy, errorSpy);
    expect(logs).toContain("test.label");
    expect(logs).not.toContain(RECIPIENT);
    expect(logs).not.toContain("secret");
  });

  it("treats a render error as a failure too", async () => {
    configure({ RESEND_API_KEY: "re_test", EMAIL_FROM: "x@example.test" });
    const result = await deliverSafely("test.label", RECIPIENT, () => {
      throw new Error("boom");
    });
    expect(result).toBe("failed");
  });
});
