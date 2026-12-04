"use server";

import { revalidatePath } from "next/cache";
import {
  appointmentRangeSchema,
  setAppointmentStatusSchema,
} from "@/modules/clinic/validators/appointmentSchema";
import * as appointmentService from "@/modules/clinic/services/appointmentService";
import type { Appointment } from "@/modules/clinic/types/appointment";
import * as bookingNotificationService from "@/modules/clinic/services/bookingNotificationService";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireRole } from "@/shared/auth/session";

// Admin day sheet + status changes (/admin/clinic/appointments). `requireRole`
// runs BEFORE `runAction`, matching `enrollmentActions.ts`: an auth failure
// throws rather than becoming a failed ActionResult, because the /admin layout
// and middleware have already redirected anyone who should not be here.

/** Day sheet / calendar range. The schema caps the span at 92 days. */
export async function listAppointmentsAction(
  input: unknown
): Promise<ActionResult<Appointment[]>> {
  await requireRole("admin");
  return runAction({
    schema: appointmentRangeSchema,
    input,
    handler: (range) => appointmentService.listAppointments(range),
  });
}

/**
 * Cancel / complete / no-show from the day sheet. Unlike the self-serve path
 * this has no time cutoff — staff correct the record after the fact.
 */
export async function setAppointmentStatusAction(
  input: unknown
): Promise<ActionResult<Appointment>> {
  await requireRole("admin");
  return runAction({
    schema: setAppointmentStatusSchema,
    input,
    handler: async (data) => {
      const before = await appointmentService.getAppointment(data.appointmentId);
      const appointment = await appointmentService.setAppointmentStatus(data);
      // Only a real transition into "cancelled" notifies; re-saving an already
      // cancelled row (or completing / no-show) sends nothing.
      if (appointment.status === "cancelled" && before.status !== "cancelled") {
        await bookingNotificationService.notifyBookingCancelled(appointment);
      }
      // A cancellation also drops the row out of the reconciliation list.
      revalidatePath("/admin/clinic/appointments");
      revalidatePath("/admin/clinic/payments");
      return appointment;
    },
  });
}
