// Base class for typed domain errors in any module. A server action may safely
// surface an `AppError`'s message to the client; anything else (a Prisma error,
// a bug) is treated as internal and replaced with a generic message so nothing
// leaks (CONTRIBUTING.md §11).
//
// Modules subclass this with their own namespaced error — e.g. `EducationError`
// in `modules/education/constants/errors.ts`.

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "AppError";
  }
}
