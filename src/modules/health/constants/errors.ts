import { AppError } from "@/shared/errors/appError";

// Typed domain errors for the Health module; extend the shared AppError so
// `runAction` maps them without importing this module.

export class HealthFormError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = "HealthFormError";
  }
}

/** The public form is switched off (HEALTH_FORM_ENABLED is not "true"). */
export class HealthFormClosedError extends HealthFormError {
  constructor() {
    super("The health form is not available yet.", "HEALTH_FORM_CLOSED");
  }
}

export class NotFoundError extends HealthFormError {
  constructor(entity: string) {
    super(`${entity} not found`, "NOT_FOUND");
  }
}
