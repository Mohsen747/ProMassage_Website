import { describe, it, expect, vi, beforeEach } from "vitest";

// Storage and notification rules for health forms: identity goes to columns,
// health answers to JSON, and NO health answer ever reaches an email.

vi.mock("@/modules/health/repositories/healthFormRepository", () => ({
  createHealthFormSubmission: vi.fn(),
  findHealthFormList: vi.fn(),
  findHealthFormById: vi.fn(),
  markHealthFormReviewed: vi.fn(),
  countNewHealthForms: vi.fn(),
}));
vi.mock("@/modules/marketing/services/healthFormEmailService", () => ({
  sendHealthFormReceipt: vi.fn(),
  sendHealthFormAdminNotice: vi.fn(),
}));
vi.mock("@/i18n/requestLocale", () => ({ getRequestLocaleSafe: vi.fn() }));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import * as healthFormRepository from "@/modules/health/repositories/healthFormRepository";
import * as healthFormEmailService from "@/modules/marketing/services/healthFormEmailService";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";
import { requireRole } from "@/shared/auth/session";
import { NotFoundError } from "@/modules/health/constants/errors";
import { HEALTH_CONSENT_STATEMENTS, HEALTH_FORM_VERSION } from "@/modules/health/config/healthFormFields";
import { markReviewed, splitIdentity, submitHealthForm } from "@/modules/health/services/healthFormService";
import { toDisplayName } from "@/modules/health/services/healthFormNotificationService";
import {
  markHealthFormReviewedAction,
  submitHealthFormAction,
} from "@/modules/health/server/actions/healthFormActions";
import { renderHealthFormAdminNotice, renderHealthFormReceipt } from "@/modules/marketing/templates/healthFormEmails";
import { publicFormLimiter } from "@/shared/abuse/publicAction";

// What a real browser adds to every public submission (see shared/abuse).
const HUMAN = { hp_website: "", formElapsedMs: 8000 };

const ANSWERS = {
  firstName: "Ada",
  lastName: "Lovelace",
  dateOfBirth: "1990-05-17",
  phone: "514-555-0100",
  email: "Ada@Example.test",
  medications: "SECRET-MEDICATION",
  pregnant: "no",
};

const RAW_FORM = {
  ...ANSWERS,
  reasonForVisit: "Back",
  previousMassage: "no",
  physicianCare: "no",
  pressurePreference: "light",
  consents: HEALTH_CONSENT_STATEMENTS.map((statement) => statement.id),
  signatureName: "Ada Lovelace",
};

beforeEach(() => {
  publicFormLimiter.reset();
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.test");
  vi.stubEnv("HEALTH_FORM_ENABLED", "true");
  vi.mocked(healthFormRepository.createHealthFormSubmission).mockResolvedValue({ id: "hf_1" });
  vi.mocked(healthFormEmailService.sendHealthFormReceipt).mockResolvedValue("sent");
  vi.mocked(healthFormEmailService.sendHealthFormAdminNotice).mockResolvedValue("sent");
  vi.mocked(getRequestLocaleSafe).mockResolvedValue("fa");
});

describe("splitIdentity", () => {
  it("lifts identity out of the health answers", () => {
    const { identity, health } = splitIdentity(ANSWERS);
    expect(identity.firstName).toBe("Ada");
    expect(health).toEqual({ medications: "SECRET-MEDICATION", pregnant: "no" });
  });
});

describe("submitHealthForm", () => {
  it("stores identity in columns, answers as JSON, and the form version", async () => {
    const now = new Date("2026-12-04T15:00:00Z");
    await submitHealthForm({ answers: ANSWERS, consentIds: [], signatureName: "Ada Lovelace" }, "fa", now);

    expect(healthFormRepository.createHealthFormSubmission).toHaveBeenCalledWith({
      formVersion: HEALTH_FORM_VERSION,
      locale: "fa",
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.test",
      phone: "514-555-0100",
      dateOfBirth: new Date("1990-05-17T00:00:00.000Z"),
      answers: { medications: "SECRET-MEDICATION", pregnant: "no" },
      consentGiven: true,
      signatureName: "Ada Lovelace",
      signedAt: now,
    });
  });

  it("sends a receipt and an admin notice that carry no health data", async () => {
    await submitHealthForm({ answers: ANSWERS, consentIds: [], signatureName: "Ada Lovelace" }, "fa");

    const receiptArgs = vi.mocked(healthFormEmailService.sendHealthFormReceipt).mock.calls[0][0];
    const noticeArgs = vi.mocked(healthFormEmailService.sendHealthFormAdminNotice).mock.calls[0][0];
    expect(receiptArgs).toEqual({ to: "ada@example.test", locale: "fa", firstName: "Ada" });
    expect(noticeArgs).toEqual({
      clientDisplayName: "Ada L.",
      adminUrl: "https://site.test/admin/health-forms/hf_1",
    });
    expect(JSON.stringify([receiptArgs, noticeArgs])).not.toContain("SECRET");
  });

  it("still succeeds when email delivery fails", async () => {
    vi.mocked(healthFormEmailService.sendHealthFormReceipt).mockRejectedValue(new Error("down"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(
      submitHealthForm({ answers: ANSWERS, consentIds: [], signatureName: "Ada Lovelace" }, "en")
    ).resolves.toEqual({ id: "hf_1" });
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("SECRET");
    errorSpy.mockRestore();
  });
});

describe("markReviewed", () => {
  it("refuses an unknown submission", async () => {
    vi.mocked(healthFormRepository.findHealthFormById).mockResolvedValue(null);
    await expect(markReviewed("missing", "admin_1")).rejects.toBeInstanceOf(NotFoundError);
    expect(healthFormRepository.markHealthFormReviewed).not.toHaveBeenCalled();
  });
});

describe("actions", () => {
  it("public submit stores the form in the request language and returns only an id", async () => {
    const result = await submitHealthFormAction({ ...RAW_FORM, ...HUMAN });
    expect(result).toEqual({ ok: true, data: { id: "hf_1" } });
    expect(healthFormRepository.createHealthFormSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "fa" })
    );
  });

  it("public submit returns field codes and stores nothing when invalid", async () => {
    const result = await submitHealthFormAction({ ...HUMAN, ...RAW_FORM, consents: [] });
    expect(result).toMatchObject({ ok: false, code: "VALIDATION_ERROR", fieldErrors: { consents: ["consent"] } });
    expect(healthFormRepository.createHealthFormSubmission).not.toHaveBeenCalled();
  });

  it("marking reviewed requires an admin", async () => {
    vi.mocked(requireRole).mockRejectedValue(new Error("Insufficient permissions"));
    await expect(markHealthFormReviewedAction("cjld2cjxh0000qzrmn831i7rn")).rejects.toThrow();
    expect(healthFormRepository.markHealthFormReviewed).not.toHaveBeenCalled();
  });
});

describe("health emails", () => {
  it("receipt and staff notice contain no health content in any language", () => {
    for (const locale of ["en", "fr", "fa"] as const) {
      const receipt = renderHealthFormReceipt({ locale, firstName: "Ada" });
      expect(receipt.html).toContain(`lang="${locale}"`);
    }
    const notice = renderHealthFormAdminNotice({ clientDisplayName: toDisplayName("Ada", "lovelace"), adminUrl: "https://site.test/x" });
    expect(notice.subject).toBe("New health form: Ada L.");
    expect(notice.html).toContain("not included in this email");
  });
});
