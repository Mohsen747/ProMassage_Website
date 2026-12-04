// Machine-assisted translation — to be reviewed by a native Persian speaker.
const healthForm = {
  meta: {
    title: "فرم سلامت مراجعه‌کننده | پرومساژ",
    description: "پیش از ماساژ، فرم محرمانه‌ی سلامت خود را تکمیل کنید.",
  },
  eyebrow: "کلینیک پرومساژ",
  title: "فرم سلامت مراجعه‌کننده",
  intro: "لطفاً پیش از جلسه این فرم را تکمیل کنید. حدود ۵ دقیقه زمان می‌برد.",
  privacyNote:
    "پاسخ‌های شما محرمانه است. فقط کارکنان کلینیک می‌توانند آن را ببینند و فقط برای مراقبت از شما استفاده می‌شود.",
  requiredHint: "پر کردن موارد ستاره‌دار (*) الزامی است.",
  consentHeading: "رضایت‌نامه و امضا",
  submit: "ارسال فرم سلامت",
  submitting: "در حال ارسال…",
  errorSummary: "لطفاً موارد مشخص‌شده را بررسی کنید.",
  genericError: "مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
  successTitle: "سپاسگزاریم، فرم شما ارسال شد",
  successBody: "درمانگر شما پیش از جلسه آن را بررسی می‌کند.",
  errors: {
    required: "پر کردن این مورد الزامی است.",
    invalid: "لطفاً این پاسخ را بررسی کنید.",
    tooLong: "این پاسخ بیش از حد طولانی است.",
    consent: "لطفاً همه‌ی موارد را تأیید کنید.",
    signature: "برای امضا، نام کامل خود را تایپ کنید.",
  },
  // Shown instead of the form while HEALTH_FORM_ENABLED is off (pre-launch).
  comingSoon: {
    title: "به‌زودی",
    body: "فرم سلامت آنلاین به‌زودی در اینجا در دسترس خواهد بود.",
  },
} as const;

export default healthForm;
