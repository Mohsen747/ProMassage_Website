import { AppError } from "@/shared/errors/appError";

// Typed domain errors for the Health module; extend the shared AppError so
// `runAction` maps them without importing this module.

export class HealthFormError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = "HealthFormError";
  }
}

export class NotFoundError extends HealthFormError {
  constructor(entity: string) {
    super(`${entity} not found`, "NOT_FOUND");
  }
}
