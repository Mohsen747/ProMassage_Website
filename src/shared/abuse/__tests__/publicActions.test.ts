import { describe, it, expect, vi, beforeEach } from "vitest";

// Integration tests for the abuse guard on the public server actions: a refused
// submission must reach neither the service (no database row) nor the email
// service, and every refusal must look the same to the client.

const requestHeaders = new Map<string, string>();
vi.mock("next/headers", () => ({
  headers: () => ({ get: (name: string) => requestHeaders.get(name) ?? null }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// These tests cover the on-site booking flow itself, which is kept for when the
// switch in config/booking.ts is turned back on; bookingDisabled.test.ts covers "off".
vi.mock("@/config/booking", () => ({ isPointeClaireBookingEnabled: () => true }));
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "fr"),
  getTranslations: vi.fn(async () => (key: string) => `fr:formGuard.${key}`),
}));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn(), requireUser: vi.fn() }));
vi.mock("@/modules/crm/services/contactMessageService", () => ({
  submitContactMessage: vi.fn(),
  setContactMessageStatus: vi.fn(),
}));
vi.mock("@/modules/clinic/services/appointmentService", () => ({
  bookAppointment: vi.fn(),
  getAppointmentByConfirmationCode: vi.fn(),
  buildConfirmation: vi.fn(),
}));
vi.mock("@/modules/clinic/services/bookingNotificationService", () => ({
  notifyBookingConfirmed: vi.fn(),
  notifyBookingCancelled: vi.fn(),
}));
vi.mock("@/modules/health/services/healthFormService", () => ({
  submitHealthForm: vi.fn(),
  markReviewed: vi.fn(),
}));
vi.mock("@/modules/marketing/services/emailService", () => ({}));

import * as contactMessageService from "@/modules/crm/services/contactMessageService";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import * as bookingNotificationService from "@/modules/clinic/services/bookingNotificationService";
import * as healthFormService from "@/modules/health/services/healthFormService";
import { submitContactMessageAction } from "@/modules/crm/server/actions/contactActions";
import { submitBookingAction } from "@/modules/clinic/server/actions/bookingActions";
import { submitHealthFormAction } from "@/modules/health/server/actions/healthFormActions";
import { publicFormLimiter } from "@/shared/abuse/publicAction";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";

const HUMAN = { hp_website: "", formElapsedMs: 8000 };
const CONTACT = {
  name: "Ada Lovelace",
  email: "ada@example.test",
  phone: "514-555-0100",
  message: "Do you have time on Saturday?",
};
const REJECTED = { ok: false, error: "fr:formGuard.rejected", code: "SUBMISSION_REJECTED" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  publicFormLimiter.reset();
  vi.stubEnv("HEALTH_FORM_ENABLED", "true");
  requestHeaders.clear();
  requestHeaders.set("x-forwarded-for", "203.0.113.7, 10.0.0.1");
  vi.mocked(contactMessageService.submitContactMessage).mockResolvedValue({ id: "m1" } as ContactMessage);
});

describe("contact form guard", () => {
  it("lets a normal submission through", async () => {
    const result = await submitContactMessageAction({ ...CONTACT, ...HUMAN });
    expect(result).toEqual({ ok: true, data: { id: "m1" } });
    expect(contactMessageService.submitContactMessage).toHaveBeenCalledWith(CONTACT, "fr");
  });

  it.each([
    ["a filled honeypot", { ...CONTACT, hp_website: "http://spam.example", formElapsedMs: 8000 }],
    ["a too-fast submit", { ...CONTACT, hp_website: "", formElapsedMs: 200 }],
    ["missing guard fields", CONTACT],
  ])("refuses %s with the neutral localized message and writes nothing", async (_label, input) => {
    const result = await submitContactMessageAction(input);
    expect(result).toEqual(REJECTED);
    expect(contactMessageService.submitContactMessage).not.toHaveBeenCalled();
  });

  it("refuses the 6th message from one IP in an hour", async () => {
    for (let i = 0; i < 5; i += 1) {
      const ok = await submitContactMessageAction({ ...CONTACT, email: `p${i}@example.test`, ...HUMAN });
      expect(ok.ok).toBe(true);
    }
    const result = await submitContactMessageAction({ ...CONTACT, email: "p9@example.test", ...HUMAN });
    expect(result).toEqual(REJECTED);
    expect(contactMessageService.submitContactMessage).toHaveBeenCalledTimes(5);
  });

  it("refuses the 4th message from one email in an hour, even from new IPs", async () => {
    for (let i = 0; i < 3; i += 1) {
      requestHeaders.set("x-forwarded-for", `198.51.100.${i}`);
      expect((await submitContactMessageAction({ ...CONTACT, ...HUMAN })).ok).toBe(true);
    }
    requestHeaders.set("x-forwarded-for", "198.51.100.99");
    expect(await submitContactMessageAction({ ...CONTACT, ...HUMAN })).toEqual(REJECTED);
    expect(contactMessageService.submitContactMessage).toHaveBeenCalledTimes(3);
  });

  it("does not charge an attempt for a submission that fails validation", async () => {
    for (let i = 0; i < 6; i += 1) {
      const invalid = await submitContactMessageAction({ ...CONTACT, email: "not-an-email", ...HUMAN });
      expect(invalid.ok === false && invalid.code).toBe("VALIDATION_ERROR");
    }
    expect((await submitContactMessageAction({ ...CONTACT, ...HUMAN })).ok).toBe(true);
  });
});

describe("guest booking guard", () => {
  it("refuses a bot booking before the booking or any email happens", async () => {
    const result = await submitBookingAction({
      locationId: "cjld2cjxh0000qzrmn831i7rn",
      practitionerId: "cjld2cjxh0000qzrmn831i7ro",
      serviceSlug: "swedish-relaxation",
      startsAt: new Date("2026-12-10T15:00:00Z"),
      clientFirstName: "Bot",
      clientLastName: "Bot",
      clientEmail: "bot@example.test",
      clientPhone: "514-555-0100",
      hp_website: "x",
      formElapsedMs: 9000,
    });
    expect(result).toEqual(REJECTED);
    expect(appointmentService.bookAppointment).not.toHaveBeenCalled();
    expect(bookingNotificationService.notifyBookingConfirmed).not.toHaveBeenCalled();
  });
});

describe("health form guard", () => {
  it("refuses a too-fast submission before anything is stored", async () => {
    const result = await submitHealthFormAction({ firstName: "Ada", hp_website: "", formElapsedMs: 100 });
    expect(result).toEqual(REJECTED);
    expect(healthFormService.submitHealthForm).not.toHaveBeenCalled();
  });
});
