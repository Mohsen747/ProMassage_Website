import { describe, it, expect, vi, beforeEach } from "vitest";

// Pointe-Claire on-site booking switched off (config/booking.ts): the public
// booking actions refuse without touching the database or the rate limiter,
// /book redirects to the Kirkland JaneApp page, and existing appointments
// (confirmation lookup) keep working.

vi.mock("@/config/booking", () => ({ isPointeClaireBookingEnabled: vi.fn() }));
vi.mock("@/modules/clinic/services/appointmentService", () => ({
  bookAppointment: vi.fn(),
  getAppointmentByConfirmationCode: vi.fn(),
  buildConfirmation: vi.fn(),
}));
vi.mock("@/modules/clinic/services/availabilityService", () => ({ getBookableSlots: vi.fn() }));
vi.mock("@/modules/clinic/services/clinicDirectoryService", () => ({ getBookingDirectory: vi.fn() }));
vi.mock("@/modules/clinic/services/bookingNotificationService", () => ({ notifyBookingConfirmed: vi.fn() }));
vi.mock("@/i18n/requestLocale", () => ({ getRequestLocaleSafe: vi.fn() }));
vi.mock("@/shared/abuse/publicAction", () => ({ runPublicAction: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

import { isPointeClaireBookingEnabled } from "@/config/booking";
import { siteConfig } from "@/config/site";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import * as availabilityService from "@/modules/clinic/services/availabilityService";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import { runPublicAction } from "@/shared/abuse/publicAction";
import {
  getBookableSlotsAction,
  lookupBookingAction,
  submitBookingAction,
} from "@/modules/clinic/server/actions/bookingActions";
import { getBookingDirectoryAction } from "@/modules/clinic/server/actions/directoryActions";
import BookPage from "@/app/[locale]/book/page";

const DISABLED = { ok: false, code: "BOOKING_DISABLED" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isPointeClaireBookingEnabled).mockReturnValue(false);
});

describe("Pointe-Claire booking switched off", () => {
  it("points Book Now at the Kirkland JaneApp page", () => {
    expect(siteConfig.ctas.bookingUrl).toMatch(/^https:\/\/[a-z0-9-]+\.janeapp\.com\//);
  });

  it("refuses new bookings before validation or rate limiting", async () => {
    expect(await submitBookingAction({ anything: true })).toMatchObject(DISABLED);
    expect(runPublicAction).not.toHaveBeenCalled();
    expect(appointmentService.bookAppointment).not.toHaveBeenCalled();
  });

  it("refuses slot and directory lookups", async () => {
    expect(await getBookableSlotsAction({})).toMatchObject(DISABLED);
    expect(await getBookingDirectoryAction()).toMatchObject(DISABLED);
    expect(availabilityService.getBookableSlots).not.toHaveBeenCalled();
    expect(clinicDirectoryService.getBookingDirectory).not.toHaveBeenCalled();
  });

  it("still lets clients look up an existing booking", async () => {
    vi.mocked(appointmentService.getAppointmentByConfirmationCode).mockResolvedValue(
      {} as Awaited<ReturnType<typeof appointmentService.getAppointmentByConfirmationCode>>
    );
    await lookupBookingAction("H7K2M9PQ");
    expect(appointmentService.getAppointmentByConfirmationCode).toHaveBeenCalled();
  });

  it("redirects /book to the Kirkland JaneApp page without loading the directory", async () => {
    await expect(BookPage()).rejects.toThrow(`NEXT_REDIRECT:${siteConfig.ctas.bookingUrl}`);
    expect(clinicDirectoryService.getBookingDirectory).not.toHaveBeenCalled();
  });
});

describe("Pointe-Claire booking switched back on", () => {
  it("lets the booking actions run again", async () => {
    vi.mocked(isPointeClaireBookingEnabled).mockReturnValue(true);
    vi.mocked(runPublicAction).mockResolvedValue({ ok: true, data: null } as never);
    vi.mocked(clinicDirectoryService.getBookingDirectory).mockResolvedValue(
      {} as Awaited<ReturnType<typeof clinicDirectoryService.getBookingDirectory>>
    );

    await submitBookingAction({});
    expect(runPublicAction).toHaveBeenCalled();
    expect(await getBookingDirectoryAction()).toMatchObject({ ok: true });
  });
});
