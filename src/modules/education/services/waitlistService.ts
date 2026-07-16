import type { WaitlistEntry, WaitlistStatus } from "@/modules/education/types/waitlist";
import type { WaitlistFormInput } from "@/modules/education/validators/waitlistSchema";
import * as waitlistRepository from "@/modules/education/repositories/waitlistRepository";

// Waitlist business logic. A submission ALWAYS persists — there is no course
// lookup on the write path, so an empty courses table can never block it.
// (Item 1 root cause: the old form never saved anything at all.)

export async function submitWaitlist(form: WaitlistFormInput): Promise<WaitlistEntry> {
  return waitlistRepository.createWaitlistEntry({
    name: form.name,
    email: form.email,
    phone: form.phone,
    programSlug: form.programSlug ?? null,
    notes: form.notes ?? null,
  });
}

export async function listWaitlist(): Promise<WaitlistEntry[]> {
  return waitlistRepository.findAllWaitlistEntries();
}

export async function setWaitlistStatus(
  id: string,
  status: WaitlistStatus
): Promise<WaitlistEntry> {
  return waitlistRepository.updateWaitlistStatus(id, status);
}

export async function countPendingWaitlist(): Promise<number> {
  return waitlistRepository.countPending();
}
