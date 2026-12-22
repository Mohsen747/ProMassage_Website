import type { EmailCopy } from "@/modules/marketing/templates/copy/emailCopyTypes";

// Machine-assisted translation — to be reviewed by a native Persian speaker.

export const EMAIL_COPY_FA: EmailCopy = {
  common: {
    clinicEyebrow: "کلینیک پرومساژ",
    academyEyebrow: "آکادمی پرومساژ",
    greeting: (name) => `${name} عزیز، سلام`,
    greetingNoName: "سلام،",
    automatedFooter:
      "این پیام به‌طور خودکار از طرف پرومساژ ارسال شده است. اگر انتظار آن را نداشتید، می‌توانید آن را نادیده بگیرید.",
  },
  contact: {
    subject: "پیام شما دریافت شد",
    heading: "از تماس شما سپاسگزاریم",
    body: "پیام شما را دریافت کردیم و در اسرع وقت با شما تماس می‌گیریم.",
    replySubject: "پاسخ به پیام شما به ProMassage",
    replyHeading: "پاسخی به پیام شما",
    replyFooter: "برای ادامهٔ گفتگو می‌توانید به همین ایمیل پاسخ دهید.",
  },
  booking: {
    confirmationSubject: (code) => `نوبت ماساژ شما تأیید شد (${code})`,
    confirmationHeading: "نوبت شما تأیید شد",
    confirmationIntro: "جزئیات نوبت شما:",
    labels: {
      service: "خدمت",
      therapist: "درمانگر",
      when: "تاریخ و ساعت",
      where: "محل",
      price: "قیمت",
      code: "کد تأیید",
    },
    paymentNote: "پرداخت در روز نوبت، در کلینیک انجام می‌شود.",
    viewBooking: "مشاهده نوبت",
    cancelButton: "لغو این نوبت",
    cancelPolicy: (hours) =>
      `تا ${hours} ساعت پیش از نوبت می‌توانید آن را به‌صورت آنلاین لغو کنید. پس از آن، لطفاً با کلینیک تماس بگیرید.`,
    cancelledSubject: (code) => `نوبت شما لغو شد (${code})`,
    cancelledHeading: "نوبت شما لغو شد",
    cancelledIntro: "نوبت زیر لغو شده است.",
    rebookButton: "رزرو زمانی دیگر",
  },
  enrollment: {
    subject: (courseName) => `ثبت‌نام شما دریافت شد: ${courseName}`,
    heading: "ثبت‌نام شما دریافت شد",
    intro: (courseName) => `از ثبت‌نام شما در دوره‌ی ${courseName} سپاسگزاریم.`,
    nextStep:
      "پس از تکمیل پرداخت، جای شما در دوره قطعی می‌شود. می‌توانید از حساب کاربری خود پرداخت کنید و وضعیت ثبت‌نام را دنبال کنید.",
    accountButton: "ورود به حساب کاربری",
  },
};
