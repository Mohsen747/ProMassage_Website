import type { EmailLocale } from "@/modules/marketing/types/email";
import type { EmailCopy } from "@/modules/marketing/templates/copy/emailCopyTypes";
import { EMAIL_COPY_EN } from "@/modules/marketing/templates/copy/en";
import { EMAIL_COPY_FR } from "@/modules/marketing/templates/copy/fr";
import { EMAIL_COPY_FA } from "@/modules/marketing/templates/copy/fa";

const COPY_BY_LOCALE: Record<EmailLocale, EmailCopy> = {
  en: EMAIL_COPY_EN,
  fr: EMAIL_COPY_FR,
  fa: EMAIL_COPY_FA,
};

export function getEmailCopy(locale: EmailLocale): EmailCopy {
  return COPY_BY_LOCALE[locale];
}

export type { EmailCopy };
