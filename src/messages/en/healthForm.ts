const healthForm = {
  meta: {
    title: "Client health form | ProMassage",
    description: "Complete your confidential health form before your massage.",
  },
  eyebrow: "ProMassage Clinic",
  title: "Client health form",
  intro: "Please complete this form before your treatment. It takes about 5 minutes.",
  privacyNote:
    "Your answers are confidential. Only clinic staff can read them, and they are used only for your care.",
  requiredHint: "Fields marked * are required.",
  consentHeading: "Consent and signature",
  submit: "Submit health form",
  submitting: "Sending…",
  errorSummary: "Please check the highlighted fields.",
  genericError: "Something went wrong. Please try again.",
  successTitle: "Thank you, your form has been sent",
  successBody: "Your therapist will review it before your treatment.",
  errors: {
    required: "This field is required.",
    invalid: "Please check this answer.",
    tooLong: "This answer is too long.",
    consent: "Please accept every statement.",
    signature: "Type your full name to sign.",
  },
} as const;

export default healthForm;
