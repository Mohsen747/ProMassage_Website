"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/shared/auth/session";
import {
  contactMessageFormSchema,
  contactMessageStatusSchema,
} from "@/shared/contact/contactMessageSchema";
import * as contactMessageService from "@/shared/contact/contactMessageService";
import type { ContactMessage } from "@/shared/contact/types";

// Self-contained result type: shared/ must not import the education module's
// action helpers (CONTRIBUTING.md §15). Same shape the education actions expose,
// so form components read the same way.
export type ContactActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export async function submitContactMessageAction(
  input: unknown
): Promise<ContactActionResult<{ id: string }>> {
  const parsed = contactMessageFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Validation failed",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }
  try {
    const message = await contactMessageService.submitContactMessage(parsed.data);
    return { ok: true, data: { id: message.id } };
  } catch {
    return { ok: false, error: "Something went wrong" };
  }
}

export async function updateContactMessageStatusAction(
  id: string,
  status: unknown
): Promise<ContactActionResult<ContactMessage>> {
  await requireRole("admin");
  const parsed = contactMessageStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { ok: false, error: "Invalid status" };
  }
  try {
    const message = await contactMessageService.setContactMessageStatus(id, parsed.data);
    revalidatePath("/admin/messages");
    return { ok: true, data: message };
  } catch {
    return { ok: false, error: "Something went wrong" };
  }
}
