"use server";

import { cancelByTokenSchema } from "@/modules/clinic/validators/appointmentSchema";
import * as cancellationService from "@/modules/clinic/services/cancellationService";
import type { CancellationPreview } from "@/modules/clinic/services/cancellationService";
import type { Appointment } from "@/modules/clinic/types/appointment";
import * as bookingNotificationService from "@/modules/clinic/services/bookingNotificationService";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { runPublicAction } from "@/shared/abuse/publicAction";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";

// Self-serve cancellation via the emailed link. The 64-hex token is the whole
// credential — there is no login on this path by design — so both actions
// validate it with the same schema the service expects and nothing else.

/**
 * Read-only: why this appointment can or cannot be cancelled right now.
 *
 * Reuses `cancelByTokenSchema` rather than declaring a token-only schema; its
 * `reason` field is optional, so `{ cancellationToken }` parses cleanly and the
 * token regex stays defined in exactly one place.
 */
export async function previewCancellationAction(
  input: unknown
): Promise<ActionResult<CancellationPreview>> {
  return runAction({
    schema: cancelByTokenSchema,
    input,
    handler: ({ cancellationToken }) =>
      cancellationService.previewCancellation(cancellationToken),
  });
}

/**
 * Cancel. Past the cutoff the service throws `CancellationClosedError`, whose
 * message already explains the window and tells the client to call the clinic —
 * `runAction` surfaces it verbatim, so the page renders it as-is.
 */
export async function cancelBookingAction(input: unknown): Promise<ActionResult<Appointment>> {
  // Per-IP limit only: the button has no inputs to trap, and each cancel emails
  // the client and the therapist.
  return runPublicAction({
    policy: SUBMISSION_POLICIES.cancellation,
    schema: cancelByTokenSchema,
    input,
    handler: async (form) => {
      const appointment = await cancellationService.cancelByToken(form);
      await bookingNotificationService.notifyBookingCancelled(appointment);
      return appointment;
    },
  });
}
