export type AppointmentStatus = "confirmed" | "cancelled" | "completed" | "no_show";

/**
 * A booked massage. Confirmed on creation — payment does not gate confirmation
 * in v0. Service name, duration and price are snapshots taken at booking time
 * and are never re-read from the catalog, so a later price change cannot
 * rewrite history.
 */
export interface Appointment {
  id: string;
  locationId: string;
  practitionerId: string;
  /** Read back as a plain string — see `PractitionerService.serviceSlug`. */
  serviceSlug: string;

  // --- snapshot at booking time ---
  serviceNameEn: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;

  /** UTC. `endsAt` excludes the practitioner's buffer. */
  startsAt: Date;
  endsAt: Date;

  status: AppointmentStatus;

  // The client is a guest — no User account, no login.
  clientFirstName: string;
  clientLastName: string;
  clientEmail: string;
  clientPhone: string;
  clientNotes: string | null;
  /** Site language at booking time; drives the language of every email. */
  clientLocale: string;

  /** Shown to the client; used for the public confirmation page lookup. */
  confirmationCode: string;
  /** Bearer token for the self-serve cancel link in the confirmation email. */
  cancellationToken: string;

  createdAt: Date;
  updatedAt: Date;
}
