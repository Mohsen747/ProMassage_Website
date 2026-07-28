import { z } from "zod";
import { emailSchema, phoneSchema } from "@/shared/validators/common";

// Public /contact form. Phone is REQUIRED (see phoneSchema) — a manual-reply
// inbox is only useful with a way to reach the sender.
export const contactMessageFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  phone: phoneSchema,
  message: z.string().trim().min(1).max(2000),
});

export const contactMessageStatusSchema = z.enum(["new", "read", "responded"]);

export type ContactMessageFormInput = z.infer<typeof contactMessageFormSchema>;
export type ContactMessageStatusInput = z.infer<typeof contactMessageStatusSchema>;
