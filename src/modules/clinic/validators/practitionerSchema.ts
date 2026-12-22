import { z } from "zod";
import { emailSchema } from "@/shared/validators/common";
import { serviceSlugSchema } from "@/modules/clinic/validators/appointmentSchema";

// Admin input for creating / editing a therapist (/admin/clinic/practitioners).
// The slug is NOT an input: the service derives it from the name, so two admins
// can never disagree on a URL-safe spelling.

/** Upper bound for turnover time; a longer gap is a schedule change, not a buffer. */
export const MAX_BUFFER_MINUTES = 120;

export const practitionerFormSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(60),
  lastName: z.string().trim().min(1, "Last name is required").max(60),
  email: emailSchema,
  bio: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((value) => (value ? value : null)),
  bufferMinutes: z.coerce.number().int().min(0).max(MAX_BUFFER_MINUTES),
  isActive: z.boolean(),
  serviceSlugs: z
    .array(serviceSlugSchema)
    .min(1, "Choose at least one treatment")
    .transform((slugs) => Array.from(new Set(slugs))),
});

export type PractitionerFormInput = z.infer<typeof practitionerFormSchema>;
