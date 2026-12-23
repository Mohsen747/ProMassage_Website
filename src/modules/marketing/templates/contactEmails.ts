import type {
  ContactAcknowledgementArgs,
  ContactAdminNoticeArgs,
  ContactReplyArgs,
  EmailContent,
} from "@/modules/marketing/types/email";
import { getEmailCopy } from "@/modules/marketing/templates/copy";
import {
  detailsTable,
  paragraph,
  preformattedText,
  renderEmailLayout,
} from "@/modules/marketing/templates/emailLayout";

// Contact form emails: an acknowledgement to the sender (in the page language)
// and a notice to the clinic inbox (English, staff-facing). Pure rendering.
// The staff notice never includes the message text — see ContactAdminNoticeArgs.

export function renderContactAcknowledgement({
  name,
  locale,
}: Omit<ContactAcknowledgementArgs, "to" | "replyTo">): EmailContent {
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
  adminUrl,
}: ContactAdminNoticeArgs): EmailContent {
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
        paragraph("The message itself is not included in this email. Sign in to the admin panel to read it."),
      ],
      button: { label: "Read the message in admin", url: adminUrl },
      footer: "Sent automatically when someone uses the contact form.",
    }),
  };
}

/**
 * An admin's reply to the sender. Chrome (heading, greeting, footer) is in the
 * chosen language; the body is the admin's own text, escaped, line breaks kept.
 * The sender's original message is not quoted back.
 */
export function renderContactReply({
  name,
  locale,
  replyText,
}: Omit<ContactReplyArgs, "to" | "replyTo">): EmailContent {
  const copy = getEmailCopy(locale);
  return {
    subject: copy.contact.replySubject,
    html: renderEmailLayout({
      locale,
      eyebrow: copy.common.clinicEyebrow,
      heading: copy.contact.replyHeading,
      blocks: [
        paragraph(name ? copy.common.greeting(name) : copy.common.greetingNoName),
        preformattedText(replyText),
      ],
      footer: copy.contact.replyFooter,
    }),
  };
}
