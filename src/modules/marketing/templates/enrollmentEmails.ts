import type { EmailContent, EnrollmentConfirmationArgs } from "@/modules/marketing/types/email";
import { getEmailCopy } from "@/modules/marketing/templates/copy";
import { paragraph, renderEmailLayout } from "@/modules/marketing/templates/emailLayout";

// Academy enrollment confirmation, in the language of the enrollment page.
// Deliberately shows no price: tier pricing is private and lives in the
// student's account.

export function renderEnrollmentConfirmation({
  locale,
  firstName,
  courseName,
  accountUrl,
}: Omit<EnrollmentConfirmationArgs, "to">): EmailContent {
  const copy = getEmailCopy(locale);
  return {
    subject: copy.enrollment.subject(courseName),
    html: renderEmailLayout({
      locale,
      eyebrow: copy.common.academyEyebrow,
      heading: copy.enrollment.heading,
      blocks: [
        paragraph(firstName ? copy.common.greeting(firstName) : copy.common.greetingNoName),
        paragraph(copy.enrollment.intro(courseName)),
        paragraph(copy.enrollment.nextStep),
      ],
      button: { label: copy.enrollment.accountButton, url: accountUrl },
      footer: copy.common.automatedFooter,
    }),
  };
}
