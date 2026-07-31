import type { ServiceSlug } from "@/data/serviceBase";
import type { Appointment } from "@/modules/clinic/types/appointment";
import type { AvailabilityException } from "@/modules/clinic/types/availability";
import type { Location } from "@/modules/clinic/types/location";
import type { Practitioner } from "@/modules/clinic/types/practitioner";
import type { SlotQueryInput } from "@/modules/clinic/validators/availabilitySchema";
import * as appointmentRepository from "@/modules/clinic/repositories/appointmentRepository";
import * as availabilityRepository from "@/modules/clinic/repositories/availabilityRepository";
import * as locationRepository from "@/modules/clinic/repositories/locationRepository";
import * as practitionerRepository from "@/modules/clinic/repositories/practitionerRepository";
import {
  BookingTooSoonError,
  InvalidStateError,
  NotFoundError,
  ServiceNotOfferedError,
  SlotNotBookableError,
} from "@/modules/clinic/constants/errors";
import {
  CONFLICT_QUERY_PADDING_MINUTES,
  MIN_BOOKING_LEAD_MINUTES,
  MINUTES_PER_DAY,
  SLOT_INTERVAL_MINUTES,
} from "@/modules/clinic/constants";
import { getServiceSnapshot } from "@/modules/clinic/services/serviceCatalog";
import {
  addMinutes,
  calendarDateOf,
  generateStartMinutes,
  instantsOverlap,
  isSameCalendarDate,
  localMinutesToUtc,
  normalizeIntervals,
  parseCalendarDate,
  subtractIntervals,
  toUtcMidnight,
  weekdayOf,
  type CalendarDate,
  type MinuteInterval,
} from "@/modules/clinic/services/slotMath";

// The rule engine the repositories deliberately left out: what is actually
// bookable, once weekly hours, dated overrides, buffers, room count and lead
// time have all had their say. Interval and timezone arithmetic lives in
// `slotMath.ts`; this file only decides policy and talks to repositories.

export interface BookableSlot {
  startsAt: Date;
  /** Excludes the practitioner buffer, exactly like `Appointment.endsAt`. */
  endsAt: Date;
  /** Minutes from local midnight — convenient for grouping a day's slots in the UI. */
  startMinute: number;
}

/** Everything a slot decision needs, resolved once and reused. */
interface BookingContext {
  location: Location;
  practitioner: Practitioner;
  durationMinutes: number;
}

/**
 * Resolve and authorize the (location, practitioner, service) triple.
 *
 * Both entry points below go through this, which is why `appointmentService`
 * gets the "does this practitioner actually offer this treatment?" check for
 * free rather than duplicating it.
 */
async function loadBookingContext(
  locationId: string,
  practitionerId: string,
  serviceSlug: ServiceSlug
): Promise<BookingContext> {
  const location = await locationRepository.findLocationById(locationId);
  if (!location || !location.isActive) throw new NotFoundError("Location");

  const practitioner = await practitionerRepository.findPractitionerById(practitionerId);
  if (!practitioner || !practitioner.isActive) throw new NotFoundError("Practitioner");

  const locationIds = await practitionerRepository.findLocationIdsByPractitioner(practitionerId);
  if (!locationIds.includes(location.id)) {
    throw new InvalidStateError("This practitioner does not work at this location");
  }

  const offered = await practitionerRepository.findServiceSlugsByPractitioner(practitionerId);
  if (!offered.includes(serviceSlug)) throw new ServiceNotOfferedError(serviceSlug);

  if (location.treatmentRoomCount < 1) {
    throw new InvalidStateError("This location has no treatment rooms configured");
  }

  return {
    location,
    practitioner,
    durationMinutes: getServiceSnapshot(serviceSlug).durationMinutes,
  };
}

/**
 * Working windows for one local day, in minutes from local midnight.
 *
 * Layering, in order: weekly rules for that weekday → plus `extra` exceptions →
 * minus `block` exceptions. A `block` with null start/end is a whole day off and
 * wipes everything, including any `extra` on the same date; that ordering is
 * deliberate — "I'm away that day" should beat a stale added shift.
 */
function buildWorkingIntervals(
  weeklyIntervals: MinuteInterval[],
  exceptions: AvailabilityException[]
): MinuteInterval[] {
  const wholeDayOff = exceptions.some(
    (exception) =>
      exception.kind === "block" &&
      exception.startMinute === null &&
      exception.endMinute === null
  );
  if (wholeDayOff) return [];

  const extras = exceptions
    .filter((exception) => exception.kind === "extra")
    .map(toInterval)
    .filter((interval): interval is MinuteInterval => interval !== null);

  const blocks = exceptions
    .filter((exception) => exception.kind === "block")
    .map(toInterval)
    .filter((interval): interval is MinuteInterval => interval !== null);

  return subtractIntervals(normalizeIntervals([...weeklyIntervals, ...extras]), blocks);
}

/** A partial exception needs both bounds to mean anything; half-filled rows are ignored. */
function toInterval(exception: AvailabilityException): MinuteInterval | null {
  if (exception.startMinute === null || exception.endMinute === null) return null;
  return { startMinute: exception.startMinute, endMinute: exception.endMinute };
}

/**
 * Does `[start, end)` collide with an existing appointment for this
 * practitioner? The existing appointment is widened by `bufferMinutes` on BOTH
 * sides, so the turnover gap is honoured whether the new booking lands before or
 * after it. `endsAt` on the row itself excludes the buffer by definition.
 */
function conflictsWithPractitioner(
  start: Date,
  end: Date,
  appointments: Appointment[],
  bufferMinutes: number
): boolean {
  return appointments.some((appointment) =>
    instantsOverlap(
      start,
      end,
      addMinutes(appointment.startsAt, -bufferMinutes),
      addMinutes(appointment.endsAt, bufferMinutes)
    )
  );
}

/**
 * Room ceiling: `treatmentRoomCount` stands in for a Room model, so a slot is
 * refused once that many appointments are already running at the location,
 * whoever is treating them. Counted on the raw treatment intervals — buffer is a
 * therapist's turnover time, not an hour the room is unusable by anyone else.
 */
function exceedsRoomCapacity(
  start: Date,
  end: Date,
  locationAppointments: Appointment[],
  treatmentRoomCount: number
): boolean {
  const concurrent = locationAppointments.filter((appointment) =>
    instantsOverlap(start, end, appointment.startsAt, appointment.endsAt)
  ).length;
  return concurrent >= treatmentRoomCount;
}

/**
 * Every bookable start time for one practitioner, treatment and local day.
 *
 * `now` is injectable so lead-time behaviour can be tested without waiting for
 * the clock (CONTRIBUTING.md §16).
 */
export async function getBookableSlots(
  query: SlotQueryInput,
  now: Date = new Date()
): Promise<BookableSlot[]> {
  const context = await loadBookingContext(
    query.locationId,
    query.practitionerId,
    query.serviceSlug
  );
  const date = parseCalendarDate(query.date);
  const intervals = await getWorkingIntervals(context, date);
  if (intervals.length === 0) return [];

  const candidates = toCandidateSlots(intervals, date, context);
  if (candidates.length === 0) return [];

  const earliestAllowed = addMinutes(now, MIN_BOOKING_LEAD_MINUTES);
  const inFuture = candidates.filter((slot) => slot.startsAt.getTime() >= earliestAllowed.getTime());
  if (inFuture.length === 0) return [];

  const { practitionerAppointments, locationAppointments } = await loadConflicts(
    context,
    inFuture[0].startsAt,
    inFuture[inFuture.length - 1].endsAt
  );

  return inFuture.filter(
    (slot) =>
      !conflictsWithPractitioner(
        slot.startsAt,
        slot.endsAt,
        practitionerAppointments,
        context.practitioner.bufferMinutes
      ) &&
      !exceedsRoomCapacity(
        slot.startsAt,
        slot.endsAt,
        locationAppointments,
        context.location.treatmentRoomCount
      )
  );
}

/** Weekly rules + dated overrides for one local day, merged into working windows. */
async function getWorkingIntervals(
  context: BookingContext,
  date: CalendarDate
): Promise<MinuteInterval[]> {
  const dayAsUtcMidnight = toUtcMidnight(date);

  const rules = await availabilityRepository.findAvailabilityRulesByPractitioner(
    context.practitioner.id,
    { locationId: context.location.id, activeOn: dayAsUtcMidnight }
  );
  const weeklyIntervals = rules
    .filter((rule) => rule.weekday === weekdayOf(date))
    .map((rule) => ({ startMinute: rule.startMinute, endMinute: rule.endMinute }));

  // Exceptions are practitioner-wide (no locationId column), so they apply
  // wherever the therapist is working that day.
  const exceptions = await availabilityRepository.findAvailabilityExceptionsByPractitioner(
    context.practitioner.id,
    dayAsUtcMidnight,
    dayAsUtcMidnight
  );
  const forThisDay = exceptions.filter((exception) => isSameCalendarDate(exception.date, date));

  return buildWorkingIntervals(weeklyIntervals, forThisDay);
}

/**
 * Grid the working windows into candidate slots and convert each local start to
 * the instant it names. A start whose wall clock does not exist — the one hour
 * skipped each spring — yields `null` and is dropped rather than silently
 * shifted an hour (see `localMinutesToUtc`).
 */
function toCandidateSlots(
  intervals: MinuteInterval[],
  date: CalendarDate,
  context: BookingContext
): BookableSlot[] {
  const slots: BookableSlot[] = [];

  for (const interval of intervals) {
    const startMinutes = generateStartMinutes(
      interval,
      context.durationMinutes,
      SLOT_INTERVAL_MINUTES
    );
    for (const startMinute of startMinutes) {
      if (startMinute >= MINUTES_PER_DAY) continue;
      const startsAt = localMinutesToUtc(date, startMinute, context.location.timezone);
      if (!startsAt) continue;
      slots.push({
        startsAt,
        endsAt: addMinutes(startsAt, context.durationMinutes),
        startMinute,
      });
    }
  }

  return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/**
 * Existing appointments that could collide with the day's slots. The window is
 * padded well past the day's own bounds so an appointment starting the previous
 * evening — or its buffer — is still seen.
 */
async function loadConflicts(
  context: BookingContext,
  firstStart: Date,
  lastEnd: Date
): Promise<{ practitionerAppointments: Appointment[]; locationAppointments: Appointment[] }> {
  const from = addMinutes(firstStart, -CONFLICT_QUERY_PADDING_MINUTES);
  const to = addMinutes(lastEnd, CONFLICT_QUERY_PADDING_MINUTES);

  const [practitionerAppointments, locationAppointments] = await Promise.all([
    appointmentRepository.findAppointmentsByPractitionerInRange(
      context.practitioner.id,
      from,
      to
    ),
    appointmentRepository.findAppointmentsByLocationInRange(context.location.id, from, to),
  ]);

  return { practitionerAppointments, locationAppointments };
}

export interface SlotRequest {
  locationId: string;
  practitionerId: string;
  serviceSlug: ServiceSlug;
  startsAt: Date;
}

/**
 * Confirm a specific requested start is still bookable, or throw.
 *
 * Rather than re-deriving a narrower set of rules, this regenerates the day's
 * slots and looks for an exact instant match — so a client cannot book a time
 * the picker would never have shown, and the two paths can never disagree about
 * what "available" means. Cost is one extra day's slot generation per booking,
 * which is cheap next to the risk of two implementations drifting.
 */
export async function assertSlotAvailable(
  request: SlotRequest,
  now: Date = new Date()
): Promise<BookableSlot> {
  if (Number.isNaN(request.startsAt.getTime())) {
    throw new SlotNotBookableError("That start time is not a valid date");
  }
  if (request.startsAt.getTime() < addMinutes(now, MIN_BOOKING_LEAD_MINUTES).getTime()) {
    throw new BookingTooSoonError(MIN_BOOKING_LEAD_MINUTES);
  }

  const location = await locationRepository.findLocationById(request.locationId);
  if (!location || !location.isActive) throw new NotFoundError("Location");

  const date = calendarDateOf(request.startsAt, location.timezone);
  const slots = await getBookableSlots(
    {
      locationId: request.locationId,
      practitionerId: request.practitionerId,
      serviceSlug: request.serviceSlug,
      date: `${date.year}-${pad(date.month)}-${pad(date.day)}`,
    },
    now
  );

  const match = slots.find((slot) => slot.startsAt.getTime() === request.startsAt.getTime());
  if (!match) throw new SlotNotBookableError();
  return match;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
