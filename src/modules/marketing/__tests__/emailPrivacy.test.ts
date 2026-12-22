import { describe, it, expect } from "vitest";
import type { BookingEmailDetails, EmailContent } from "@/modules/marketing/types/email";
import * as contactEmails from "@/modules/marketing/templates/contactEmails";
import * as bookingEmails from "@/modules/marketing/templates/bookingEmails";
import * as enrollmentEmails from "@/modules/marketing/templates/enrollmentEmails";
import * as healthFormEmails from "@/modules/marketing/templates/healthFormEmails";
import * as passwordResetEmail from "@/modules/marketing/templates/passwordResetEmail";

// Privacy guard for EVERY email template: no free-text notes, no contact-form
// message and no health answers may ever appear in an email.
//
// Each template is rendered with its normal arguments PLUS "poisoned" extra
// fields carrying sentinel strings under every name such data has had or might
// get (clientNotes, message, answers, …). Templates ignore unknown fields today;
// if someone adds one of these fields back to a template, its sentinel shows up
// in the output and this test fails. A new render function with no fixture
// below also fails the test, so new templates cannot skip the check.

const NOTES = "NOTES-SENTINEL-4f1c";
const MESSAGE = "MESSAGE-SENTINEL-8a2e";
const HEALTH = "HEALTH-SENTINEL-c93b";
const SENTINELS = [NOTES, MESSAGE, HEALTH];

const POISON = {
  clientNotes: NOTES,
  notes: NOTES,
  message: MESSAGE,
  body: MESSAGE,
  answers: { medications: HEALTH, healthConditions: HEALTH, allergies: HEALTH },
  healthAnswers: HEALTH,
  medications: HEALTH,
  healthConditions: HEALTH,
  allergies: HEALTH,
};

const DETAILS: BookingEmailDetails = {
  clientFirstName: "Ada",
  clientLastName: "Lovelace",
  serviceName: "Swedish Relaxation",
  practitionerName: "Test Therapist",
  startsAt: new Date("2026-12-07T15:00:00Z"),
  timezone: "America/Toronto",
  locationName: "Hymus",
  locationAddress: "1 Example St",
  priceCents: 11000,
  currency: "CAD",
  confirmationCode: "H7K2M9PQ",
};

const URL = "https://site.test/x";

/** Valid arguments for every exported render function, by export name. */
const FIXTURES: Record<string, Record<string, unknown>> = {
  renderContactAcknowledgement: { locale: "en", name: "Ada" },
  renderContactAdminNotice: { name: "Ada", email: "ada@example.test", phone: "514-555-0100", adminUrl: URL },
  // The admin's own reply text (`replyText`) is the point of this email; the
  // poisoned fields check that the sender's message is never quoted back.
  renderContactReply: { locale: "en", name: "Ada", replyText: "Thanks for writing." },
  renderBookingConfirmation: {
    locale: "en",
    details: DETAILS,
    confirmationUrl: URL,
    cancelUrl: URL,
    cancelCutoffHours: 24,
  },
  renderBookingCancellation: { locale: "en", details: DETAILS, bookUrl: URL },
  renderTherapistBookingAlert: { details: DETAILS, adminUrl: URL },
  renderTherapistCancellation: { details: DETAILS },
  renderEnrollmentConfirmation: { locale: "en", firstName: "Ada", courseName: "Course", accountUrl: URL },
  renderHealthFormReceipt: { locale: "en", firstName: "Ada" },
  renderHealthFormAdminNotice: { clientDisplayName: "Ada L.", adminUrl: URL },
  renderPasswordResetEmail: { firstName: "Ada", resetUrl: URL },
};

type RenderFn = (args: Record<string, unknown>) => EmailContent;

const TEMPLATE_MODULES = [contactEmails, bookingEmails, enrollmentEmails, healthFormEmails, passwordResetEmail];

const RENDERERS: Array<[string, RenderFn]> = TEMPLATE_MODULES.flatMap((module) =>
  Object.entries(module)
    .filter(([name, value]) => name.startsWith("render") && typeof value === "function")
    .map(([name, value]) => [name, value as RenderFn] as [string, RenderFn])
);

describe("email privacy", () => {
  it("has a fixture for every exported render function", () => {
    const missing = RENDERERS.map(([name]) => name).filter((name) => !(name in FIXTURES));
    expect(missing).toEqual([]);
    expect(RENDERERS.length).toBe(Object.keys(FIXTURES).length);
  });

  it.each(RENDERERS)("%s renders no notes, message text or health data", (name, render) => {
    const fixture = FIXTURES[name];
    if (!fixture) throw new Error(`No fixture for ${name}`);
    for (const locale of ["en", "fr", "fa"]) {
      const args = { ...fixture, ...POISON, ...("locale" in fixture ? { locale } : {}) };
      const email = render(args);
      const output = `${email.subject}\n${email.html}`;
      for (const sentinel of SENTINELS) expect(output).not.toContain(sentinel);
    }
  });

  it("puts the poison in the booking details too, where a template might reach for it", () => {
    const details = { ...DETAILS, ...POISON } as BookingEmailDetails;
    for (const [name, render] of RENDERERS) {
      const fixture = FIXTURES[name];
      if (!fixture || !("details" in fixture)) continue;
      const email = render({ ...fixture, details });
      for (const sentinel of SENTINELS) expect(`${email.subject}${email.html}`).not.toContain(sentinel);
    }
  });
});
