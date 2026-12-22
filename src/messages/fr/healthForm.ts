// Machine-assisted translation — to be reviewed by a native French speaker.
// The form questions themselves are bilingual FA/EN; French pages show English.
const healthForm = {
  meta: {
    title: "Formulaire de santé du client | ProMassage",
    description: "Remplissez votre formulaire de santé confidentiel avant votre massage.",
  },
  eyebrow: "Clinique ProMassage",
  title: "Formulaire de santé",
  intro:
    "Veuillez remplir ce formulaire avant votre soin. Cela prend environ 5 minutes. Les questions sont en anglais.",
  privacyNote:
    "Vos réponses sont confidentielles. Seul le personnel de la clinique peut les lire, et elles servent uniquement à vos soins.",
  requiredHint: "Les champs marqués d'un * sont obligatoires.",
  consentHeading: "Consentement et signature",
  submit: "Envoyer le formulaire",
  submitting: "Envoi…",
  errorSummary: "Veuillez vérifier les champs indiqués.",
  genericError: "Une erreur est survenue. Veuillez réessayer.",
  successTitle: "Merci, votre formulaire a été envoyé",
  successBody: "Votre thérapeute le consultera avant votre soin.",
  errors: {
    required: "Ce champ est obligatoire.",
    invalid: "Veuillez vérifier cette réponse.",
    tooLong: "Cette réponse est trop longue.",
    consent: "Veuillez accepter chaque énoncé.",
    signature: "Tapez votre nom complet pour signer.",
  },
  // Shown instead of the form while HEALTH_FORM_ENABLED is off (pre-launch).
  comingSoon: {
    title: "Bientôt disponible",
    body: "Le formulaire de santé en ligne sera bientôt disponible ici.",
  },
} as const;

export default healthForm;
