import { sendEmail } from "@/modules/marketing/server/email/resendClient";
import { renderPasswordResetEmail } from "@/modules/marketing/templates/passwordResetEmail";
import type {
  PasswordResetEmailArgs,
  SendEmailResult,
} from "@/modules/marketing/types/email";

// The Marketing module's outbound-email API. Other modules call these functions
// and never touch a template or the transport directly — same rule the education
// module applies to its repositories.

export async function sendPasswordResetEmail({
  to,
  firstName,
  resetUrl,
}: PasswordResetEmailArgs): Promise<SendEmailResult> {
  return sendEmail(to, renderPasswordResetEmail({ firstName, resetUrl }));
}
