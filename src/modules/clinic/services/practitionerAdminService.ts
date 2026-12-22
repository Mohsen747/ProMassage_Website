import { SERVICE_SLUGS, type ServiceSlug } from "@/data/serviceBase";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import type { AvailabilityException, AvailabilityRule } from "@/modules/clinic/types/availability";
import type { PractitionerFormInput } from "@/modules/clinic/validators/practitionerSchema";
import type { TimeOffInput, WeeklyHoursInput } from "@/modules/clinic/validators/scheduleSchema";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import * as availabilityRepository from "@/modules/clinic/repositories/availabilityRepository";
import { InvalidStateError, NotFoundError } from "@/modules/clinic/constants/errors";
import {
  getHymusLocation,
  getPractitionerServiceSlugs,
} from "@/modules/clinic/services/clinicDirectoryService";
import { parseCalendarDate, toUtcMidnight } from "@/modules/clinic/services/slotMath";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";

// Admin management of therapists and their schedules. The booking engine
// (`availabilityService`) reads the same rows, so anything saved here is what
// guests see in the slot picker — there is no separate "publish" step.

/** Why a therapist does or does not appear in the public booking picker. */
export type BookingReadiness = "bookable" | "inactive" | "no_services" | "no_hours";

export interface PractitionerSummary {
  practitioner: Practitioner;
  serviceSlugs: ServiceSlug[];
  weeklyShiftCount: number;
  readiness: BookingReadiness;
}

export interface PractitionerDetail extends PractitionerSummary {
  weeklyRules: AvailabilityRule[];
  upcomingTimeOff: AvailabilityException[];
}

/** Every catalog treatment as a checkbox option: "Swedish Relaxation (60 min)". */
export function listCatalogServiceOptions(): Array<{ slug: ServiceSlug; label: string }> {
  return SERVICE_SLUGS.map((slug) => {
    const snapshot = getServiceSnapshot(slug);
    return { slug, label: `${snapshot.serviceNameEn} (${snapshot.durationMinutes} min)` };
  });
}

/** Lowercase ASCII, hyphen-separated; accents are stripped ("Hélène" → "helene"). */
export function slugifyName(firstName: string, lastName: string): string {
  const slug = `${firstName} ${lastName}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "therapist";
}

/** First free slug among `base`, `base-2`, `base-3`, … */
export async function allocateUniqueSlug(
  base: string,
  isTaken: (slug: string) => Promise<boolean>
): Promise<string> {
  for (let suffix = 1; suffix < 1000; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new InvalidStateError("Could not allocate a unique therapist URL");
}

/** Pure: the reason (if any) a therapist cannot be booked online. */
export function getBookingReadiness(
  practitioner: Pick<Practitioner, "isActive">,
  serviceCount: number,
  weeklyShiftCount: number
): BookingReadiness {
  if (!practitioner.isActive) return "inactive";
  if (serviceCount === 0) return "no_services";
  if (weeklyShiftCount === 0) return "no_hours";
  return "bookable";
}

async function requirePractitioner(id: string): Promise<Practitioner> {
  const practitioner = await practitionerRepository.findPractitionerById(id);
  if (!practitioner) throw new NotFoundError("Practitioner");
  return practitioner;
}

async function summarize(practitioner: Practitioner, locationId: string): Promise<PractitionerSummary> {
  const serviceSlugs = await getPractitionerServiceSlugs(practitioner.id);
  const rules = await availabilityRepository.findAvailabilityRulesByPractitioner(practitioner.id, {
    locationId,
  });
  return {
    practitioner,
    serviceSlugs,
    weeklyShiftCount: rules.length,
    readiness: getBookingReadiness(practitioner, serviceSlugs.length, rules.length),
  };
}

export async function listPractitionersForAdmin(): Promise<PractitionerSummary[]> {
  const location = await getHymusLocation();
  const practitioners = await practitionerRepository.findAllPractitioners();
  return Promise.all(practitioners.map((entry) => summarize(entry, location.id)));
}

/** `today` is the local calendar date (YYYY-MM-DD) the time-off list starts from. */
export async function getPractitionerDetail(id: string, today: string): Promise<PractitionerDetail> {
  const location = await getHymusLocation();
  const practitioner = await requirePractitioner(id);
  const summary = await summarize(practitioner, location.id);
  const weeklyRules = await availabilityRepository.findAvailabilityRulesByPractitioner(id, {
    locationId: location.id,
  });
  const upcomingTimeOff = await availabilityRepository.findUpcomingExceptionsByPractitioner(
    id,
    toUtcMidnight(parseCalendarDate(today))
  );
  return { ...summary, weeklyRules, upcomingTimeOff };
}

/** New therapists are assigned to Hymus, the only in-house location. */
export async function createPractitioner(form: PractitionerFormInput): Promise<Practitioner> {
  const location = await getHymusLocation();
  const slug = await allocateUniqueSlug(
    slugifyName(form.firstName, form.lastName),
    async (candidate) => (await practitionerRepository.findPractitionerBySlug(candidate)) !== null
  );
  const { serviceSlugs, ...details } = form;
  return practitionerRepository.createPractitioner({ ...details, slug }, [location.id], serviceSlugs);
}

export async function updatePractitioner(
  id: string,
  form: PractitionerFormInput
): Promise<Practitioner> {
  await requirePractitioner(id);
  const { serviceSlugs, ...details } = form;
  return practitionerRepository.updatePractitioner(id, details, serviceSlugs);
}

export async function setWeeklyHours(
  practitionerId: string,
  input: WeeklyHoursInput
): Promise<AvailabilityRule[]> {
  await requirePractitioner(practitionerId);
  const location = await getHymusLocation();
  return availabilityRepository.replaceOpenEndedRules(practitionerId, location.id, input.shifts);
}

export async function addTimeOff(
  practitionerId: string,
  input: TimeOffInput
): Promise<AvailabilityException> {
  await requirePractitioner(practitionerId);
  return availabilityRepository.createAvailabilityException({
    practitionerId,
    date: toUtcMidnight(parseCalendarDate(input.date)),
    kind: input.kind,
    startMinute: input.startMinute,
    endMinute: input.endMinute,
    note: input.note,
  });
}

/** Removes one override; refuses one that belongs to a different therapist. */
export async function removeTimeOff(practitionerId: string, exceptionId: string): Promise<void> {
  const exception = await availabilityRepository.findAvailabilityExceptionById(exceptionId);
  if (!exception || exception.practitionerId !== practitionerId) {
    throw new NotFoundError("Time off entry");
  }
  await availabilityRepository.deleteAvailabilityException(exceptionId);
}
