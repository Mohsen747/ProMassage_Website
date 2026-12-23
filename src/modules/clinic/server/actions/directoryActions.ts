"use server";

import { z } from "zod";
import * as clinicDirectoryService from "@/modules/clinic/services/clinicDirectoryService";
import type { BookingDirectory } from "@/modules/clinic/services/clinicDirectoryService";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { isPointeClaireBookingEnabled } from "@/config/booking";
import { OnlineBookingDisabledError } from "@/modules/clinic/constants/errors";

// Everything the booking picker needs before it can ask an availability
// question. `/book` resolves this server-side during render; the booking sheet
// cannot — it is mounted in the Navbar on every page, so loading it eagerly
// would put three queries on every page view. This action lets the sheet fetch
// it lazily, the moment someone actually picks Pointe-Claire.

export type {
  BookingDirectory,
  DirectoryPractitioner,
  DirectoryService,
} from "@/modules/clinic/services/clinicDirectoryService";

export async function getBookingDirectoryAction(): Promise<ActionResult<BookingDirectory>> {
  if (!isPointeClaireBookingEnabled()) {
    const error = new OnlineBookingDisabledError();
    return { ok: false, error: error.message, code: error.code };
  }
  return runAction({
    // No input to validate, but the wrapper is still the single place errors and
    // result shape are decided, so the action goes through it with a trivial schema.
    schema: z.undefined(),
    input: undefined,
    handler: () => clinicDirectoryService.getBookingDirectory(),
  });
}
