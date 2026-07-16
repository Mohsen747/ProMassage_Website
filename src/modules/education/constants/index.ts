import type { CourseCategory, CourseFormat } from "@/modules/education/types/course";
import type { IntakeSeason, IntakeStatus } from "@/modules/education/types/schedule";

// Public category labels (English). Localized copy still lives in next-intl
// message bundles; these map DB enum values → display order/labels.
export const COURSE_CATEGORY_LABELS: Record<CourseCategory, string> = {
  Introductory: "Introductory",
  ProfessionalDiploma: "Professional Diploma",
  ContinuingEducation: "Continuing Education",
};

export const COURSE_CATEGORY_ORDER: CourseCategory[] = [
  "Introductory",
  "ProfessionalDiploma",
  "ContinuingEducation",
];

// Delivery-format labels (admin-only UI is English). Reserved for future
// Zoom/Google Meet support — no video integration yet.
export const COURSE_FORMAT_LABELS: Record<CourseFormat, string> = {
  in_person: "In person",
  online: "Online",
  hybrid: "Hybrid",
};

export const COURSE_FORMAT_ORDER: CourseFormat[] = ["in_person", "online", "hybrid"];

// Intake (schedule) admin option lists.
export const INTAKE_SEASON_ORDER: IntakeSeason[] = ["Fall", "Winter", "Spring", "Summer"];

export const INTAKE_STATUS_LABELS: Record<IntakeStatus, string> = {
  scheduled: "Scheduled",
  open: "Open",
  full: "Full",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const INTAKE_STATUS_ORDER: IntakeStatus[] = [
  "scheduled",
  "open",
  "full",
  "in_progress",
  "completed",
  "cancelled",
];

export const DEFAULT_CURRENCY = "CAD";

// Multipliers used to derive non-public tiers from the public group price.
export const PRICING_TIER_MULTIPLIER = {
  group: 1,
  semi_individual: 1.5,
  individual: 2,
} as const;
