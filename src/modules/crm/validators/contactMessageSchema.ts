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

/** Admin reply from /admin/messages. `locale` picks the email's greeting/footer language. */
export const contactMessageReplySchema = z.object({
  messageId: z.string().trim().min(1).max(64),
  body: z.string().trim().min(1, "Write a reply first.").max(5000),
  locale: z.enum(["en", "fr", "fa"]),
});

export type ContactMessageFormInput = z.infer<typeof contactMessageFormSchema>;
export type ContactMessageStatusInput = z.infer<typeof contactMessageStatusSchema>;
export type ContactMessageReplyInput = z.infer<typeof contactMessageReplySchema>;
