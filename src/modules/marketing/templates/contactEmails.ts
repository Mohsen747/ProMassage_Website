import type {
  ContactAcknowledgementArgs,
  ContactAdminNoticeArgs,
  EmailContent,
} from "@/modules/marketing/types/email";
import { getEmailCopy } from "@/modules/marketing/templates/copy";
import {
  detailsTable,
  escapeHtml,
  paragraph,
  renderEmailLayout,
} from "@/modules/marketing/templates/emailLayout";

// Contact form emails: an acknowledgement to the sender (in the page language)
// and a notice to the clinic inbox (English, staff-facing). Pure rendering.

export function renderContactAcknowledgement({
  name,
  locale,
}: Omit<ContactAcknowledgementArgs, "to">): EmailContent {
  const copy = getEmailCopy(locale);
  return {
    subject: copy.contact.subject,
    html: renderEmailLayout({
      locale,
      eyebrow: copy.common.clinicEyebrow,
      heading: copy.contact.heading,
      blocks: [
        paragraph(name ? copy.common.greeting(name) : copy.common.greetingNoName),
        paragraph(copy.contact.body),
      ],
      footer: copy.common.automatedFooter,
    }),
  };
}

export function renderContactAdminNotice({
  name,
  email,
  phone,
  message,
  adminUrl,
}: ContactAdminNoticeArgs): EmailContent {
  const messageHtml = `<p style="margin:0 0 20px;padding:12px 16px;background:#fafaf9;border-left:3px solid #4E6F5C;white-space:pre-wrap;line-height:1.6;">${escapeHtml(message)}</p>`;
  return {
    subject: `New contact message from ${name}`,
    html: renderEmailLayout({
      locale: "en",
      eyebrow: "ProMassage · Staff notice",
      heading: "New contact form message",
      blocks: [
        detailsTable([
          ["Name", name],
          ["Email", email],
          ["Phone", phone],
        ]),
        messageHtml,
      ],
      button: { label: "Open messages in admin", url: adminUrl },
      footer: "Reply to the sender directly from your own email.",
    }),
  };
}
