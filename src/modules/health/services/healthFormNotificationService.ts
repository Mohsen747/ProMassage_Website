import * as healthFormEmailService from "@/modules/marketing/services/healthFormEmailService";
import { toEmailLocale, type EmailDeliveryOutcome } from "@/modules/marketing/types/email";
import { getLocalizedSiteUrl } from "@/lib/siteUrl";

// Receipt to the client + notice to staff after a health form is stored.
// Neither email carries health information. Best-effort: never throws.

export interface HealthFormNotificationInput {
  email: string;
  firstName: string;
  lastName: string;
  locale: string;
  submissionId: string;
}

export interface HealthFormNotificationResult {
  client: EmailDeliveryOutcome;
  admin: EmailDeliveryOutcome;
}

/** "Ada L." — staff can recognise the client without the full name in an inbox. */
export function toDisplayName(firstName: string, lastName: string): string {
  const initial = lastName.trim().charAt(0);
  return initial ? `${firstName.trim()} ${initial.toUpperCase()}.` : firstName.trim();
}

export async function notifyHealthFormSubmitted(
  input: HealthFormNotificationInput
): Promise<HealthFormNotificationResult> {
  try {
    const [client, admin] = await Promise.all([
      healthFormEmailService.sendHealthFormReceipt({
        to: input.email,
        locale: toEmailLocale(input.locale),
        firstName: input.firstName,
      }),
      healthFormEmailService.sendHealthFormAdminNotice({
        clientDisplayName: toDisplayName(input.firstName, input.lastName),
        adminUrl: getLocalizedSiteUrl(`/admin/health-forms/${input.submissionId}`, "en"),
      }),
    ]);
    return { client, admin };
  } catch {
    console.error("[email] healthForm.submitted: could not prepare notifications");
    return { client: "failed", admin: "failed" };
  }
}
