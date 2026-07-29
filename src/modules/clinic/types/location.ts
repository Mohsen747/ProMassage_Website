// Domain types for the Clinic module. Deliberately independent of Prisma's
// generated types so UI/services depend on the domain, not the ORM.

export interface Location {
  id: string;
  slug: string;
  name: string;
  addressLine1: string;
  city: string;
  postalCode: string;
  /** IANA zone — availability minutes are converted to UTC through this. */
  timezone: string;
  /** Concurrent-appointment ceiling; stands in for a full Room model. */
  treatmentRoomCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
