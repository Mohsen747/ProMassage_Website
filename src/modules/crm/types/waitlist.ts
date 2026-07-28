export type WaitlistStatus = "pending" | "contacted" | "enrolled";

export interface WaitlistEntry {
  id: string;
  name: string;
  email: string;
  phone: string;
  // Static program slug the visitor selected (source of truth with 0 DB courses).
  programSlug: string | null;
  // Optional link to a real Course row, once one exists. Kept as a plain id —
  // CRM never joins to the education module's Course (see README → Boundary).
  courseId: string | null;
  status: WaitlistStatus;
  notes: string | null;
  createdAt: Date;
}
