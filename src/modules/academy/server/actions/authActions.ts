"use server";

import {
  signupSchema,
  profileUpdateSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/modules/academy/validators/studentSchema";
import * as studentService from "@/modules/academy/services/studentService";
import * as passwordResetService from "@/modules/academy/services/passwordResetService";
import type { Student } from "@/modules/academy/types/student";
import { runAction, type ActionResult } from "@/shared/actions/actionResult";
import { requireUser } from "@/shared/auth/session";
import { runPublicAction } from "@/shared/abuse/publicAction";
import { SUBMISSION_POLICIES } from "@/shared/abuse/submissionPolicies";

// Shared auth actions (/signup, /account/profile). Login itself is handled by
// the Auth.js credentials provider, not a custom action. Password hashing is
// applied inside studentService via the shared auth layer.

export async function signupAction(input: unknown): Promise<ActionResult<Student>> {
  return runPublicAction({
    policy: SUBMISSION_POLICIES.signup,
    schema: signupSchema,
    input,
    emailOf: (data) => data.email,
    handler: (data) => studentService.registerStudent(data),
  });
}

// Anti-enumeration: this ALWAYS resolves to a generic success, whether or not
// the email is registered and even if the email send fails. Delivery/infra
// errors are logged server-side only. Only a malformed email is surfaced.
export async function requestPasswordResetAction(input: unknown): Promise<ActionResult<null>> {
  return runPublicAction({
    policy: SUBMISSION_POLICIES.passwordReset,
    schema: forgotPasswordSchema,
    input,
    emailOf: (data) => data.email,
    handler: async ({ email }) => {
      try {
        await passwordResetService.requestReset(email);
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("[password-reset] requestReset failed:", error);
      }
      return null;
    },
  });
}

// Validates the token + new password and applies the change. An invalid/expired
// token surfaces as a typed AcademyError (INVALID_RESET_TOKEN) to the form.
export async function resetPasswordAction(input: unknown): Promise<ActionResult<null>> {
  return runAction({
    schema: resetPasswordSchema,
    input,
    handler: async (data) => {
      await passwordResetService.resetPassword(data);
      return null;
    },
  });
}

export async function updateProfileAction(input: unknown): Promise<ActionResult<Student>> {
  const user = await requireUser();
  return runAction({
    schema: profileUpdateSchema,
    input,
    handler: (data) => studentService.updateProfile(user.id, data),
  });
}
