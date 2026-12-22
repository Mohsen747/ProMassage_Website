import { AppError } from "@/shared/errors/appError";

// Typed domain errors for the Academy module. Services throw these; server
// actions catch them and map to user-facing results (CONTRIBUTING.md §11).
// Extends the shared `AppError` so `runAction` (now in shared/) can recognize
// them without importing anything from this module.

export class AcademyError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = "AcademyError";
  }
}

export class NotFoundError extends AcademyError {
  constructor(entity: string) {
    super(`${entity} not found`, "NOT_FOUND");
  }
}

export class CapacityFullError extends AcademyError {
  constructor() {
    super("This intake has reached capacity", "CAPACITY_FULL");
  }
}

export class DuplicateEnrollmentError extends AcademyError {
  constructor() {
    super("Student is already enrolled in this course intake", "DUPLICATE_ENROLLMENT");
  }
}

export class PaymentError extends AcademyError {
  constructor(message: string) {
    super(message, "PAYMENT_ERROR");
  }
}

export class InvalidStateError extends AcademyError {
  constructor(message: string) {
    super(message, "INVALID_STATE");
  }
}
