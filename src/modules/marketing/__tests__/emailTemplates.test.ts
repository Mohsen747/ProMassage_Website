import { describe, it, expect } from "vitest";
import type { BookingEmailDetails, EmailLocale } from "@/modules/marketing/types/email";
import { toEmailLocale } from "@/modules/marketing/types/email";
import {
  renderContactAcknowledgement,
  renderContactAdminNotice,
} from "@/modules/marketing/templates/contactEmails";
import {
  renderBookingCancellation,
  renderBookingConfirmation,
  renderTherapistBookingAlert,
  renderTherapistCancellation,
} from "@/modules/marketing/templates/bookingEmails";
import { renderEnrollmentConfirmation } from "@/modules/marketing/templates/enrollmentEmails";

// Pure rendering: every client-facing template works in all three locales,
// Persian is RTL, and user-supplied text is escaped.

const LOCALES: EmailLocale[] = ["en", "fr", "fa"];

const DETAILS: BookingEmailDetails = {
  clientFirstName: "Ada",
  clientLastName: "Lovelace",
  serviceName: "Swedish Relaxation",
  practitionerName: "Test Therapist",
  startsAt: new Date("2026-12-07T15:00:00Z"),
  timezone: "America/Toronto",
  locationName: "Hymus",
  locationAddress: "1 Example St, Pointe-Claire H0H 0H0",
  priceCents: 11000,
  currency: "CAD",
  confirmationCode: "H7K2M9PQ",
};

describe("toEmailLocale", () => {
  it("keeps supported locales and falls back to English", () => {
    expect(toEmailLocale("fa")).toBe("fa");
    expect(toEmailLocale("de")).toBe("en");
    expect(toEmailLocale(null)).toBe("en");
  });
});

describe.each(LOCALES)("client templates in %s", (locale) => {
  it("render booking confirmation with code, cancel link and clinic-local time", () => {
    const email = renderBookingConfirmation({
      locale,
      details: DETAILS,
      confirmationUrl: "https://site.test/book/confirmation/H7K2M9PQ",
      cancelUrl: "https://site.test/book/cancel/abc",
      cancelCutoffHours: 24,
    });
    expect(email.subject).toContain("H7K2M9PQ");
    expect(email.html).toContain("https://site.test/book/cancel/abc");
    expect(email.html).toContain(`lang="${locale}"`);
    expect(email.html).toContain(locale === "fa" ? 'dir="rtl"' : 'dir="ltr"');
  });

  it("render cancellation, contact acknowledgement and enrollment", () => {
    expect(renderBookingCancellation({ locale, details: DETAILS, bookUrl: "https://site.test/book" }).subject).toContain("H7K2M9PQ");
    expect(renderContactAcknowledgement({ locale, name: "Ada" }).html).toContain("Ada");
    const enrollment = renderEnrollmentConfirmation({
      locale,
      firstName: "Ada",
      courseName: "Swedish Massage Therapy",
      accountUrl: "https://site.test/account/courses",
    });
    expect(enrollment.subject).toContain("Swedish Massage Therapy");
    expect(enrollment.html).not.toMatch(/\$\s?\d/);
  });
});

describe("booking confirmation (English)", () => {
  it("shows the clinic-local time, not UTC", () => {
    const email = renderBookingConfirmation({
      locale: "en",
      details: DETAILS,
      confirmationUrl: "https://site.test/c",
      cancelUrl: "https://site.test/x",
      cancelCutoffHours: 24,
    });
    expect(email.html).toContain("10:00");
    expect(email.html).toContain("24 hours");
  });
});

describe("escaping", () => {
  it("escapes user text in client and staff emails", () => {
    const hostile = '<script>alert("x")</script>';
    expect(renderContactAcknowledgement({ locale: "en", name: hostile }).html).not.toContain("<script>");
    const notice = renderContactAdminNotice({
      name: hostile,
      email: "a@example.test",
      phone: "514-555-0100",
      message: hostile,
      adminUrl: "https://site.test/admin/messages",
    });
    expect(notice.html).not.toContain("<script>");
    expect(notice.html).toContain("&lt;script&gt;");
  });
});

describe("therapist emails", () => {
  it("include client contact and notes only when present", () => {
    const withNotes = renderTherapistBookingAlert({
      details: DETAILS,
      clientEmail: "ada@example.test",
      clientPhone: "514-555-0100",
      clientNotes: "Lower back",
    });
    expect(withNotes.html).toContain("Lower back");
    const withoutNotes = renderTherapistBookingAlert({
      details: DETAILS,
      clientEmail: "ada@example.test",
      clientPhone: "514-555-0100",
      clientNotes: null,
    });
    expect(withoutNotes.html).not.toContain("Client notes");
    expect(renderTherapistCancellation({ details: DETAILS }).subject).toMatch(/^Cancelled/);
  });
});
