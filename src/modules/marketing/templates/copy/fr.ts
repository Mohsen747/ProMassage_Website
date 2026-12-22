import type { EmailCopy } from "@/modules/marketing/templates/copy/emailCopyTypes";

// Machine-assisted translation — to be reviewed by a native French speaker.

export const EMAIL_COPY_FR: EmailCopy = {
  common: {
    clinicEyebrow: "Clinique ProMassage",
    academyEyebrow: "Académie ProMassage",
    greeting: (name) => `Bonjour ${name},`,
    greetingNoName: "Bonjour,",
    automatedFooter:
      "Ceci est un message automatique de ProMassage. Si vous ne l'attendiez pas, vous pouvez l'ignorer.",
  },
  contact: {
    subject: "Nous avons bien reçu votre message",
    heading: "Merci de nous avoir écrit",
    body: "Nous avons bien reçu votre message et vous répondrons dans les meilleurs délais.",
    replySubject: "Réponse à votre message à ProMassage",
    replyHeading: "Une réponse à votre message",
    replyFooter: "Vous pouvez répondre à ce courriel pour poursuivre la conversation.",
  },
  booking: {
    confirmationSubject: (code) => `Votre rendez-vous de massage est confirmé (${code})`,
    confirmationHeading: "Votre rendez-vous est confirmé",
    confirmationIntro: "Voici les détails de votre réservation.",
    labels: {
      service: "Soin",
      therapist: "Thérapeute",
      when: "Date et heure",
      where: "Lieu",
      price: "Prix",
      code: "Code de confirmation",
    },
    paymentNote: "Le paiement se fait à la clinique le jour de votre rendez-vous.",
    viewBooking: "Voir ma réservation",
    cancelButton: "Annuler ce rendez-vous",
    cancelPolicy: (hours) =>
      `Vous pouvez annuler en ligne jusqu'à ${hours} heures avant votre rendez-vous. Passé ce délai, veuillez communiquer avec la clinique.`,
    cancelledSubject: (code) => `Votre rendez-vous a été annulé (${code})`,
    cancelledHeading: "Votre rendez-vous a été annulé",
    cancelledIntro: "Le rendez-vous suivant est maintenant annulé.",
    rebookButton: "Réserver un autre moment",
  },
  enrollment: {
    subject: (courseName) => `Inscription reçue : ${courseName}`,
    heading: "Nous avons bien reçu votre inscription",
    intro: (courseName) => `Merci de vous être inscrit(e) à ${courseName}.`,
    nextStep:
      "Votre place est réservée une fois le paiement effectué. Vous pouvez payer et suivre votre inscription depuis votre compte.",
    accountButton: "Accéder à mon compte",
  },
};
