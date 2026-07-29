export interface Practitioner {
  id: string;
  /** Set only if the therapist also has a login; v0 leaves it null. */
  userId: string | null;
  firstName: string;
  lastName: string;
  slug: string;
  bio: string | null;
  photoUrl: string | null;
  /** Notification address — independent of any User record. */
  email: string;
  /** Turnover time reserved after each appointment. */
  bufferMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Which clinics a therapist works at. */
export interface PractitionerLocation {
  practitionerId: string;
  locationId: string;
}

/**
 * Which treatments a therapist offers. `serviceSlug` is read back as a plain
 * string because the DB column is unconstrained — only writes are narrowed to
 * `ServiceSlug` (the catalog in `src/data/serviceBase.ts` stays the source of
 * truth, so there is no Service table to drift from it).
 */
export interface PractitionerService {
  practitionerId: string;
  serviceSlug: string;
}
