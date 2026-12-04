import type {
  BookingCancellationArgs,
  BookingConfirmationArgs,
  BookingEmailDetails,
  EmailContent,
  EmailLocale,
  TherapistBookingAlertArgs,
  TherapistCancellationArgs,
} from "@/modules/marketing/types/email";
import { getEmailCopy } from "@/modules/marketing/templates/copy";
import { formatEmailDateTime, formatEmailPrice } from "@/modules/marketing/templates/emailFormat";
import {
  detailsTable,
  escapeHtml,
  paragraph,
  renderEmailLayout,
} from "@/modules/marketing/templates/emailLayout";

// Clinic booking emails. Client-facing ones use the language the booking was
// made in; therapist-facing ones are English. Pure rendering — no I/O.
// Therapist emails never include client notes or contact details (see
// TherapistBookingAlertArgs); they link to the admin booking sheet instead.

function clientDetailsRows(details: BookingEmailDetails, locale: EmailLocale): Array<[string, string]> {
  const labels = getEmailCopy(locale).booking.labels;
  return [
    [labels.service, details.serviceName],
    [labels.therapist, details.practitionerName],
    [labels.when, formatEmailDateTime(details.startsAt, details.timezone, locale)],
    [labels.where, `${details.locationName} — ${details.locationAddress}`],
    [labels.price, formatEmailPrice(details.priceCents, details.currency, locale)],
    [labels.code, details.confirmationCode],
  ];
}

export function renderBookingConfirmation({
  locale,
  details,
  confirmationUrl,
  cancelUrl,
  cancelCutoffHours,
}: Omit<BookingConfirmationArgs, "to">): EmailContent {
  const copy = getEmailCopy(locale);
  const cancelLink = `<p style="margin:0 0 16px;line-height:1.6;"><a href="${escapeHtml(cancelUrl)}" style="color:#b91c1c;">${escapeHtml(copy.booking.cancelButton)}</a></p>`;
  return {
    subject: copy.booking.confirmationSubject(details.confirmationCode),
    html: renderEmailLayout({
      locale,
      eyebrow: copy.common.clinicEyebrow,
      heading: copy.booking.confirmationHeading,
      blocks: [
        paragraph(copy.common.greeting(details.clientFirstName)),
        paragraph(copy.booking.confirmationIntro),
        detailsTable(clientDetailsRows(details, locale)),
        paragraph(copy.booking.paymentNote),
        paragraph(copy.booking.cancelPolicy(cancelCutoffHours)),
        cancelLink,
      ],
      button: { label: copy.booking.viewBooking, url: confirmationUrl },
      footer: copy.common.automatedFooter,
    }),
  };
}

export function renderBookingCancellation({
  locale,
  details,
  bookUrl,
}: Omit<BookingCancellationArgs, "to">): EmailContent {
  const copy = getEmailCopy(locale);
  return {
    subject: copy.booking.cancelledSubject(details.confirmationCode),
    html: renderEmailLayout({
      locale,
      eyebrow: copy.common.clinicEyebrow,
      heading: copy.booking.cancelledHeading,
      blocks: [
        paragraph(copy.common.greeting(details.clientFirstName)),
        paragraph(copy.booking.cancelledIntro),
        detailsTable(clientDetailsRows(details, locale).slice(0, 3)),
      ],
      button: { label: copy.booking.rebookButton, url: bookUrl },
      footer: copy.common.automatedFooter,
    }),
  };
}

function therapistRows(details: BookingEmailDetails): Array<[string, string]> {
  return [
    ["Client", `${details.clientFirstName} ${details.clientLastName}`],
    ["Treatment", details.serviceName],
    ["When", formatEmailDateTime(details.startsAt, details.timezone, "en")],
    ["Where", details.locationName],
    ["Code", details.confirmationCode],
  ];
}

export function renderTherapistBookingAlert({
  details,
  adminUrl,
}: Omit<TherapistBookingAlertArgs, "to">): EmailContent {
  return {
    subject: `New booking: ${details.serviceName}, ${formatEmailDateTime(details.startsAt, details.timezone, "en")}`,
    html: renderEmailLayout({
      locale: "en",
      eyebrow: "ProMassage · Therapist notice",
      heading: "You have a new booking",
      blocks: [
        detailsTable(therapistRows(details)),
        paragraph("Any notes from the client are in the booking sheet. Sign in to the admin panel to read them."),
      ],
      button: { label: "Open the booking sheet", url: adminUrl },
      footer: "Sent automatically when a client books online at Hymus.",
    }),
  };
}

export function renderTherapistCancellation({
  details,
}: Omit<TherapistCancellationArgs, "to">): EmailContent {
  return {
    subject: `Cancelled: ${details.serviceName}, ${formatEmailDateTime(details.startsAt, details.timezone, "en")}`,
    html: renderEmailLayout({
      locale: "en",
      eyebrow: "ProMassage · Therapist notice",
      heading: "A booking was cancelled",
      blocks: [detailsTable(therapistRows(details)), paragraph("This time is free again for new bookings.")],
      footer: "Sent automatically when a booking at Hymus is cancelled.",
    }),
  };
}
