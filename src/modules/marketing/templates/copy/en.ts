import type { EmailCopy } from "@/modules/marketing/templates/copy/emailCopyTypes";

export const EMAIL_COPY_EN: EmailCopy = {
  common: {
    clinicEyebrow: "ProMassage Clinic",
    academyEyebrow: "ProMassage Academy",
    greeting: (name) => `Hi ${name},`,
    greetingNoName: "Hi,",
    automatedFooter:
      "This is an automated message from ProMassage. If you did not expect it, you can ignore it.",
  },
  contact: {
    subject: "We received your message",
    heading: "Thank you for contacting us",
    body: "We received your message and will get back to you as soon as possible.",
    replySubject: "Reply to your message to ProMassage",
    replyHeading: "A reply to your message",
    replyFooter: "You can reply to this email to continue the conversation.",
  },
  booking: {
    confirmationSubject: (code) => `Your massage appointment is confirmed (${code})`,
    confirmationHeading: "Your appointment is confirmed",
    confirmationIntro: "Here are the details of your booking.",
    labels: {
      service: "Treatment",
      therapist: "Therapist",
      when: "Date and time",
      where: "Location",
      price: "Price",
      code: "Confirmation code",
    },
    paymentNote: "Payment is collected at the clinic on the day of your appointment.",
    viewBooking: "View your booking",
    cancelButton: "Cancel this appointment",
    cancelPolicy: (hours) =>
      `You can cancel online up to ${hours} hours before your appointment. After that, please contact the clinic.`,
    cancelledSubject: (code) => `Your appointment has been cancelled (${code})`,
    cancelledHeading: "Your appointment has been cancelled",
    cancelledIntro: "The following appointment is now cancelled.",
    rebookButton: "Book another time",
  },
  enrollment: {
    subject: (courseName) => `Enrollment received: ${courseName}`,
    heading: "We received your enrollment",
    intro: (courseName) => `Thank you for enrolling in ${courseName}.`,
    nextStep:
      "Your spot is reserved once payment is complete. You can pay and follow your enrollment from your account.",
    accountButton: "Go to my account",
  },
};
