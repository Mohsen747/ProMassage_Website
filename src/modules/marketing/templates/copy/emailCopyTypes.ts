// Shape of the client-facing email copy. Every locale file must satisfy this
// interface, so a string added in English cannot be forgotten in FR or FA.
// Staff-facing emails (admin, therapist) are English-only and live in their
// templates.

export interface EmailCopy {
  common: {
    clinicEyebrow: string;
    academyEyebrow: string;
    greeting: (name: string) => string;
    greetingNoName: string;
    automatedFooter: string;
  };
  contact: {
    subject: string;
    heading: string;
    body: string;
    replySubject: string;
    replyHeading: string;
    replyFooter: string;
  };
  booking: {
    confirmationSubject: (code: string) => string;
    confirmationHeading: string;
    confirmationIntro: string;
    labels: {
      service: string;
      therapist: string;
      when: string;
      where: string;
      price: string;
      code: string;
    };
    paymentNote: string;
    viewBooking: string;
    cancelButton: string;
    cancelPolicy: (hours: number) => string;
    cancelledSubject: (code: string) => string;
    cancelledHeading: string;
    cancelledIntro: string;
    rebookButton: string;
  };
  enrollment: {
    subject: (courseName: string) => string;
    heading: string;
    intro: (courseName: string) => string;
    nextStep: string;
    accountButton: string;
  };
}
