import type { EmailContent, EmailLocale } from "@/modules/marketing/types/email";
import type {
  HealthFormAdminNoticeArgs,
  HealthFormReceiptArgs,
} from "@/modules/marketing/types/healthFormEmail";
import { paragraph, renderEmailLayout } from "@/modules/marketing/templates/emailLayout";
import { getEmailCopy } from "@/modules/marketing/templates/copy";

// Health intake emails. NEVER include any answer from the form — email is not
// a safe place for health information. Pure rendering.

interface ReceiptCopy {
  subject: string;
  heading: string;
  body: string;
}

// FR/FA machine-assisted — to be reviewed by native speakers.
const RECEIPT_COPY: Record<EmailLocale, ReceiptCopy> = {
  en: {
    subject: "We received your health form",
    heading: "Thank you — your health form is received",
    body: "Your therapist will review it before your treatment. If anything in your health changes, please tell your therapist at your visit.",
  },
  fr: {
    subject: "Nous avons bien reçu votre formulaire de santé",
    heading: "Merci — votre formulaire de santé a été reçu",
    body: "Votre thérapeute le consultera avant votre soin. Si votre état de santé change, veuillez en informer votre thérapeute lors de votre visite.",
  },
  fa: {
    subject: "فرم سلامت شما دریافت شد",
    heading: "سپاسگزاریم — فرم سلامت شما دریافت شد",
    body: "درمانگر شما پیش از جلسه آن را بررسی می‌کند. اگر تغییری در وضعیت سلامت شما ایجاد شد، لطفاً هنگام مراجعه به درمانگر اطلاع دهید.",
  },
};

export function renderHealthFormReceipt({
  locale,
  firstName,
}: Omit<HealthFormReceiptArgs, "to">): EmailContent {
  const copy = RECEIPT_COPY[locale];
  const common = getEmailCopy(locale).common;
  return {
    subject: copy.subject,
    html: renderEmailLayout({
      locale,
      eyebrow: common.clinicEyebrow,
      heading: copy.heading,
      blocks: [
        paragraph(firstName ? common.greeting(firstName) : common.greetingNoName),
        paragraph(copy.body),
      ],
      footer: common.automatedFooter,
    }),
  };
}

export function renderHealthFormAdminNotice({
  clientDisplayName,
  adminUrl,
}: HealthFormAdminNoticeArgs): EmailContent {
  return {
    subject: `New health form: ${clientDisplayName}`,
    html: renderEmailLayout({
      locale: "en",
      eyebrow: "ProMassage · Staff notice",
      heading: "A new health form was submitted",
      blocks: [
        paragraph(`From: ${clientDisplayName}.`),
        paragraph("Health details are not included in this email. Open the admin panel to read it."),
      ],
      button: { label: "Open in admin", url: adminUrl },
      footer: "Sent automatically when a client submits the health form.",
    }),
  };
}
