import { describe, it, expect, vi, beforeEach } from "vitest";

// Booking emails are sent after the booking/cancellation commits and can never
// fail it. Covers the notification service and its wiring into the actions.

vi.mock("@/modules/marketing/services/emailService", () => ({
  sendBookingConfirmation: vi.fn(),
  sendTherapistBookingAlert: vi.fn(),
  sendBookingCancellation: vi.fn(),
  sendTherapistCancellation: vi.fn(),
}));
vi.mock("@/modules/clinic/services/appointmentService", () => ({
  buildConfirmation: vi.fn(),
  bookAppointment: vi.fn(),
  getAppointment: vi.fn(),
  setAppointmentStatus: vi.fn(),
  getAppointmentByConfirmationCode: vi.fn(),
}));
vi.mock("@/modules/clinic/services/cancellationService", () => ({
  cancelByToken: vi.fn(),
  previewCancellation: vi.fn(),
}));
vi.mock("@/i18n/requestLocale", () => ({ getRequestLocaleSafe: vi.fn() }));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// These tests cover the on-site booking flow itself, which is kept for when the
// switch in config/booking.ts is turned back on; bookingDisabled.test.ts covers "off".
vi.mock("@/config/booking", () => ({ isPointeClaireBookingEnabled: () => true }));

import * as emailService from "@/modules/marketing/services/emailService";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import * as cancellationService from "@/modules/clinic/services/cancellationService";
import { getRequestLocaleSafe } from "@/i18n/requestLocale";
import { SlotUnavailableError } from "@/modules/clinic/constants/errors";
import type { Appointment } from "@/modules/clinic/types/appointment";
import type { BookingConfirmation } from "@/modules/clinic/services/appointmentService";
import {
  notifyBookingCancelled,
  notifyBookingConfirmed,
} from "@/modules/clinic/services/bookingNotificationService";
import { submitBookingAction } from "@/modules/clinic/server/actions/bookingActions";
import { cancelBookingAction } from "@/modules/clinic/server/actions/cancellationActions";
import { setAppointmentStatusAction } from "@/modules/clinic/server/actions/appointmentAdminActions";
import { publicFormLimiter } from "@/shared/abuse/publicAction";

// What a real browser adds to every public submission (see shared/abuse).
const HUMAN = { hp_website: "", formElapsedMs: 8000 };

const APPOINTMENT = {
  id: "appt_1",
  practitionerId: "prac_1",
  status: "confirmed",
  serviceNameEn: "Swedish Relaxation",
  startsAt: new Date("2026-12-07T15:00:00Z"),
  priceCents: 11000,
  currency: "CAD",
  clientFirstName: "Ada",
  clientLastName: "Lovelace",
  clientEmail: "ada@example.test",
  clientPhone: "514-555-0100",
  clientNotes: null,
  clientLocale: "fa",
  confirmationCode: "H7K2M9PQ",
  cancellationToken: "a".repeat(64),
} as Appointment;

const CONFIRMATION = {
  appointment: APPOINTMENT,
  practitionerEmail: "therapist@example.test",
  practitionerName: "Test Therapist",
  locationName: "Hymus",
  locationAddress: "1 Example St",
  timezone: "America/Toronto",
} as BookingConfirmation;

const BOOKING_INPUT = {
  locationId: "cjld2cjxh0000qzrmn831i7rn",
  practitionerId: "cjld2cjxh0000qzrmn831i7rm",
  serviceSlug: "swedish-relaxation",
  startsAt: "2026-12-07T15:00:00Z",
  clientFirstName: "Ada",
  clientLastName: "Lovelace",
  clientEmail: "ada@example.test",
  clientPhone: "514-555-0100",
};

beforeEach(() => {
  publicFormLimiter.reset();
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.test");
  vi.mocked(emailService.sendBookingConfirmation).mockResolvedValue("sent");
  vi.mocked(emailService.sendTherapistBookingAlert).mockResolvedValue("sent");
  vi.mocked(emailService.sendBookingCancellation).mockResolvedValue("sent");
  vi.mocked(emailService.sendTherapistCancellation).mockResolvedValue("sent");
  vi.mocked(getRequestLocaleSafe).mockResolvedValue("fa");
});

describe("notifyBookingConfirmed", () => {
  it("emails the client in their booking language with localized links, and alerts the therapist", async () => {
    const result = await notifyBookingConfirmed(CONFIRMATION);

    expect(result).toEqual({ client: "sent", therapist: "sent" });
    expect(emailService.sendBookingConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "ada@example.test",
        locale: "fa",
        cancelUrl: `https://site.test/fa/book/cancel/${"a".repeat(64)}`,
        confirmationUrl: "https://site.test/fa/book/confirmation/H7K2M9PQ",
        cancelCutoffHours: 24,
      })
    );
    expect(emailService.sendTherapistBookingAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "therapist@example.test",
        adminUrl: "https://site.test/admin/clinic/appointments?date=2026-12-07&practitionerId=prac_1",
      })
    );
  });

  it("never passes the client's notes or contact details to the therapist alert", async () => {
    const notes = "NOTES-SENTINEL: recent surgery on left knee";
    await notifyBookingConfirmed({ ...CONFIRMATION, appointment: { ...APPOINTMENT, clientNotes: notes } });
    const args = vi.mocked(emailService.sendTherapistBookingAlert).mock.calls[0][0];
    const serialized = JSON.stringify(args);
    expect(serialized).not.toContain("NOTES-SENTINEL");
    expect(serialized).not.toContain(APPOINTMENT.clientPhone);
    expect(serialized).not.toContain(APPOINTMENT.clientEmail);
  });

  it("never throws, even if the email layer does", async () => {
    vi.mocked(emailService.sendBookingConfirmation).mockRejectedValue(new Error("down"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(notifyBookingConfirmed(CONFIRMATION)).resolves.toEqual({
      client: "failed",
      therapist: "failed",
    });
    errorSpy.mockRestore();
  });
});

describe("notifyBookingCancelled", () => {
  it("rebuilds details and notifies client and therapist", async () => {
    vi.mocked(appointmentService.buildConfirmation).mockResolvedValue(CONFIRMATION);
    await notifyBookingCancelled({ ...APPOINTMENT, status: "cancelled" });
    expect(emailService.sendBookingCancellation).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "fa", bookUrl: "https://site.test/fa/book" })
    );
    expect(emailService.sendTherapistCancellation).toHaveBeenCalled();
  });
});

describe("submitBookingAction", () => {
  it("stores the request locale and sends emails after booking", async () => {
    vi.mocked(appointmentService.bookAppointment).mockResolvedValue(CONFIRMATION);
    const result = await submitBookingAction({ ...BOOKING_INPUT, ...HUMAN });
    expect(result.ok).toBe(true);
    expect(appointmentService.bookAppointment).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Date),
      "fa"
    );
    expect(emailService.sendBookingConfirmation).toHaveBeenCalled();
  });

  it("succeeds even when every email fails", async () => {
    vi.mocked(appointmentService.bookAppointment).mockResolvedValue(CONFIRMATION);
    vi.mocked(emailService.sendBookingConfirmation).mockResolvedValue("failed");
    vi.mocked(emailService.sendTherapistBookingAlert).mockResolvedValue("failed");
    expect((await submitBookingAction({ ...BOOKING_INPUT, ...HUMAN })).ok).toBe(true);
  });

  it("sends nothing when the booking itself fails", async () => {
    vi.mocked(appointmentService.bookAppointment).mockRejectedValue(new SlotUnavailableError());
    const result = await submitBookingAction({ ...BOOKING_INPUT, ...HUMAN });
    expect(result).toMatchObject({ ok: false, code: "SLOT_UNAVAILABLE" });
    expect(emailService.sendBookingConfirmation).not.toHaveBeenCalled();
  });
});

describe("cancellation wiring", () => {
  it("self-serve cancel notifies", async () => {
    vi.mocked(cancellationService.cancelByToken).mockResolvedValue({ ...APPOINTMENT, status: "cancelled" });
    vi.mocked(appointmentService.buildConfirmation).mockResolvedValue(CONFIRMATION);
    const result = await cancelBookingAction({ cancellationToken: "a".repeat(64) });
    expect(result.ok).toBe(true);
    expect(emailService.sendBookingCancellation).toHaveBeenCalled();
  });

  it("admin cancel notifies only on a real transition into cancelled", async () => {
    vi.mocked(appointmentService.buildConfirmation).mockResolvedValue(CONFIRMATION);
    const input = { appointmentId: "cjld2cjxh0000qzrmn831i7rn", status: "cancelled" };

    vi.mocked(appointmentService.getAppointment).mockResolvedValue(APPOINTMENT);
    vi.mocked(appointmentService.setAppointmentStatus).mockResolvedValue({ ...APPOINTMENT, status: "cancelled" });
    await setAppointmentStatusAction(input);
    expect(emailService.sendBookingCancellation).toHaveBeenCalledTimes(1);

    vi.mocked(appointmentService.getAppointment).mockResolvedValue({ ...APPOINTMENT, status: "cancelled" });
    await setAppointmentStatusAction(input);
    expect(emailService.sendBookingCancellation).toHaveBeenCalledTimes(1);
  });

  it("marking completed sends nothing", async () => {
    vi.mocked(appointmentService.getAppointment).mockResolvedValue(APPOINTMENT);
    vi.mocked(appointmentService.setAppointmentStatus).mockResolvedValue({ ...APPOINTMENT, status: "completed" });
    await setAppointmentStatusAction({ appointmentId: "cjld2cjxh0000qzrmn831i7rn", status: "completed" });
    expect(emailService.sendBookingCancellation).not.toHaveBeenCalled();
  });
});
