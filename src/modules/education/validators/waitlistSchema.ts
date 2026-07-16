import { z } from "zod";
import { emailSchema, phoneSchema } from "@/shared/validators/common";

// Public waitlist form (/academy/schedule). Always saveable even with zero DB
// courses — `programSlug` is a plain string (static program reference), never a
// hard course id. Phone is REQUIRED (see phoneSchema).
export const waitlistFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  phone: phoneSchema,
  programSlug: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const waitlistStatusSchema = z.enum(["pending", "contacted", "enrolled"]);

export type WaitlistFormInput = z.infer<typeof waitlistFormSchema>;
export type WaitlistStatusInput = z.infer<typeof waitlistStatusSchema>;
