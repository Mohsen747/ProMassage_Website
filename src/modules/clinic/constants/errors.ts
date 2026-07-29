import { AppError } from "@/shared/errors/appError";

// Typed domain errors for the Clinic module, mirroring
// `modules/academy/constants/errors.ts`. Services throw these; server actions
// catch them and map to user-facing results (CONTRIBUTING.md §11). Extends the
// shared `AppError` so `runAction` recognizes them without importing this module.

export class ClinicError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = "ClinicError";
  }
}

export class NotFoundError extends ClinicError {
  constructor(entity: string) {
    super(`${entity} not found`, "NOT_FOUND");
  }
}

/**
 * The `@@unique([practitionerId, startsAt])` race guard fired — another booking
 * committed the same start time first. Note this catches identical start times
 * only; genuine overlap checking belongs to the availability service.
 */
export class SlotUnavailableError extends ClinicError {
  constructor() {
    super("That time slot was just taken", "SLOT_UNAVAILABLE");
  }
}
