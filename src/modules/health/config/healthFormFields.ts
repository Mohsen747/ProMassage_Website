import type {
  BilingualText,
  HealthConsentStatement,
  HealthFieldOption,
  HealthFormSection,
} from "@/modules/health/types/healthForm";

// ─────────────────────────────────────────────────────────────────────────────
// THE HEALTH INTAKE FORM FIELD LIST — edit this file to change the form.
//
// • Add, remove or reword fields here; the page, validation and admin view all
//   follow automatically. Answers are stored as JSON keyed by `id`, so no
//   database migration is needed.
// • Bump HEALTH_FORM_VERSION whenever you change fields or consent wording, so
//   each stored submission records which version the client saw.
// • Do NOT rename an existing `id` — older submissions keep the old key.
// • The five identity ids in IDENTITY_FIELD_IDS are also stored as columns and
//   must stay (rename the labels freely).
//
// Wording is a starting draft for a Quebec massage clinic, NOT reviewed legal
// or clinical text. Persian labels are machine-assisted and need a native
// review. Consent statements are PLACEHOLDERS and must be replaced.
// ─────────────────────────────────────────────────────────────────────────────

export const HEALTH_FORM_VERSION = "2026-12-draft-1";

/** Fields that are copied to their own columns (identity, contact, DOB). */
export const IDENTITY_FIELD_IDS = ["firstName", "lastName", "email", "phone", "dateOfBirth"] as const;

const YES_NO: HealthFieldOption[] = [
  { value: "yes", label: { en: "Yes", fa: "بله" } },
  { value: "no", label: { en: "No", fa: "خیر" } },
];

function option(value: string, en: string, fa: string): HealthFieldOption {
  return { value, label: { en, fa } };
}

export const HEALTH_FORM_SECTIONS: HealthFormSection[] = [
  {
    id: "personal",
    title: { en: "Personal information", fa: "اطلاعات شخصی" },
    fields: [
      { id: "firstName", type: "text", required: true, maxLength: 60, label: { en: "First name", fa: "نام" } },
      { id: "lastName", type: "text", required: true, maxLength: 60, label: { en: "Last name", fa: "نام خانوادگی" } },
      { id: "dateOfBirth", type: "date", required: true, label: { en: "Date of birth", fa: "تاریخ تولد (میلادی)" } },
      { id: "phone", type: "tel", required: true, label: { en: "Phone", fa: "شماره تلفن" } },
      { id: "email", type: "email", required: true, label: { en: "Email", fa: "ایمیل" } },
      { id: "address", type: "text", required: false, maxLength: 200, label: { en: "Address", fa: "نشانی" } },
      { id: "emergencyContactName", type: "text", required: false, maxLength: 120, label: { en: "Emergency contact name", fa: "نام فرد برای تماس اضطراری" } },
      { id: "emergencyContactPhone", type: "tel", required: false, label: { en: "Emergency contact phone", fa: "تلفن تماس اضطراری" } },
    ],
  },
  {
    id: "visit",
    title: { en: "About your visit", fa: "درباره‌ی مراجعه‌ی شما" },
    fields: [
      { id: "reasonForVisit", type: "textarea", required: true, label: { en: "Main reason for your visit", fa: "دلیل اصلی مراجعه" } },
      { id: "previousMassage", type: "radio", required: true, options: YES_NO, label: { en: "Have you had a professional massage before?", fa: "آیا قبلاً ماساژ حرفه‌ای دریافت کرده‌اید؟" } },
      {
        id: "physicianCare",
        type: "radio",
        required: true,
        options: YES_NO,
        label: { en: "Are you currently under a physician's care?", fa: "آیا در حال حاضر تحت نظر پزشک هستید؟" },
      },
      {
        id: "physicianCareDetails",
        type: "textarea",
        required: false,
        showIf: { fieldId: "physicianCare", equals: "yes" },
        label: { en: "For what?", fa: "برای چه موردی؟" },
      },
    ],
  },
  {
    id: "health",
    title: { en: "Health history", fa: "سابقه‌ی سلامت" },
    fields: [
      {
        id: "conditions",
        type: "checkboxGroup",
        required: false,
        help: { en: "Tick all that apply.", fa: "همه‌ی موارد مربوط را علامت بزنید." },
        label: { en: "Do you have, or have you had, any of the following?", fa: "آیا هر یک از موارد زیر را دارید یا داشته‌اید؟" },
        options: [
          option("highBloodPressure", "High blood pressure", "فشار خون بالا"),
          option("lowBloodPressure", "Low blood pressure", "فشار خون پایین"),
          option("heartCondition", "Heart condition", "بیماری قلبی"),
          option("bloodClots", "Blood clots / thrombosis", "لخته‌ی خون / ترومبوز"),
          option("varicoseVeins", "Varicose veins", "واریس"),
          option("diabetes", "Diabetes", "دیابت"),
          option("epilepsy", "Epilepsy / seizures", "صرع / تشنج"),
          option("cancer", "Cancer (current or past)", "سرطان (فعلی یا قبلی)"),
          option("osteoporosis", "Osteoporosis", "پوکی استخوان"),
          option("arthritis", "Arthritis", "آرتریت"),
          option("skinCondition", "Skin condition", "بیماری پوستی"),
          option("headaches", "Frequent headaches / migraines", "سردرد مکرر / میگرن"),
          option("contagious", "Contagious condition", "بیماری مسری"),
        ],
      },
      { id: "otherConditions", type: "textarea", required: false, label: { en: "Other conditions we should know about", fa: "سایر بیماری‌هایی که باید بدانیم" } },
      { id: "medications", type: "textarea", required: false, label: { en: "Current medications", fa: "داروهای مصرفی فعلی" } },
      {
        id: "allergies",
        type: "textarea",
        required: false,
        help: { en: "Including oils, lotions, nuts or latex.", fa: "از جمله روغن‌ها، لوسیون‌ها، آجیل یا لاتکس." },
        label: { en: "Allergies", fa: "حساسیت‌ها" },
      },
      { id: "injuries", type: "textarea", required: false, label: { en: "Recent injuries, surgeries or accidents", fa: "آسیب‌دیدگی، جراحی یا تصادف اخیر" } },
      {
        id: "pregnant",
        type: "radio",
        required: true,
        label: { en: "Are you pregnant?", fa: "آیا باردار هستید؟" },
        options: [...YES_NO, option("notApplicable", "Not applicable", "مورد ندارد")],
      },
      {
        id: "pregnancyWeeks",
        type: "text",
        required: true,
        maxLength: 10,
        showIf: { fieldId: "pregnant", equals: "yes" },
        label: { en: "How many weeks?", fa: "چند هفته؟" },
      },
    ],
  },
  {
    id: "massage",
    title: { en: "Your massage", fa: "ماساژ شما" },
    fields: [
      {
        id: "painAreas",
        type: "checkboxGroup",
        required: false,
        label: { en: "Areas of pain or tension", fa: "نواحی درد یا گرفتگی" },
        options: [
          option("head", "Head", "سر"),
          option("neck", "Neck", "گردن"),
          option("shoulders", "Shoulders", "شانه‌ها"),
          option("upperBack", "Upper back", "بالای کمر"),
          option("lowerBack", "Lower back", "پایین کمر"),
          option("arms", "Arms", "دست‌ها"),
          option("hands", "Hands / wrists", "کف دست / مچ"),
          option("hips", "Hips", "باسن / لگن"),
          option("legs", "Legs", "پاها"),
          option("feet", "Feet", "کف پا"),
        ],
      },
      {
        id: "painLevel",
        type: "select",
        required: false,
        label: { en: "Pain level today (0 = none, 10 = worst)", fa: "شدت درد امروز (۰ = بدون درد، ۱۰ = شدیدترین)" },
        options: Array.from({ length: 11 }, (_, level) => option(String(level), String(level), String(level))),
      },
      {
        id: "pressurePreference",
        type: "radio",
        required: true,
        label: { en: "Preferred pressure", fa: "فشار دلخواه" },
        options: [
          option("light", "Light", "ملایم"),
          option("medium", "Medium", "متوسط"),
          option("firm", "Firm", "محکم"),
          option("unsure", "Not sure", "مطمئن نیستم"),
        ],
      },
      { id: "areasToAvoid", type: "textarea", required: false, label: { en: "Areas you do not want massaged", fa: "نواحی‌ای که نمی‌خواهید ماساژ داده شود" } },
    ],
  },
];

// PLACEHOLDER consent wording — replace with the clinic's approved text
// (reviewed for Quebec requirements) before going live, and bump the version.
export const HEALTH_CONSENT_STATEMENTS: HealthConsentStatement[] = [
  {
    id: "accuracy",
    text: {
      en: "[PLACEHOLDER — replace with approved wording] I confirm the information above is accurate and complete, and I will tell my therapist about any change in my health.",
      fa: "[متن موقت — باید با متن تأییدشده جایگزین شود] تأیید می‌کنم اطلاعات بالا درست و کامل است و هرگونه تغییر در وضعیت سلامتم را به درمانگر اطلاع می‌دهم.",
    },
  },
  {
    id: "treatment",
    text: {
      en: "[PLACEHOLDER — replace with approved wording] I consent to receive massage therapy and understand I may stop the treatment at any time.",
      fa: "[متن موقت — باید با متن تأییدشده جایگزین شود] با دریافت ماساژ درمانی موافقم و می‌دانم هر زمان می‌توانم جلسه را متوقف کنم.",
    },
  },
  {
    id: "privacy",
    text: {
      en: "[PLACEHOLDER — replace with approved wording] I consent to ProMassage keeping this information confidentially in my client file.",
      fa: "[متن موقت — باید با متن تأییدشده جایگزین شود] موافقم که پرومساژ این اطلاعات را به‌صورت محرمانه در پرونده‌ی من نگه دارد.",
    },
  },
];

export const SIGNATURE_LABEL: BilingualText = {
  en: "Type your full name as your signature",
  fa: "برای امضا، نام و نام خانوادگی خود را تایپ کنید",
};

/** Every field, flattened in display order. */
export function listHealthFields() {
  return HEALTH_FORM_SECTIONS.flatMap((section) => section.fields);
}
