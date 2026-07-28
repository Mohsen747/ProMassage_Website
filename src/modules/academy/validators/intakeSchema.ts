import { z } from "zod";

// Validates admin intake create/update input
// (/admin/courses/[id]/intakes/{new,[intakeId]}).

export const intakeSeasonSchema = z.enum(["Fall", "Winter", "Spring", "Summer"]);

export const intakeStatusSchema = z.enum([
  "scheduled",
  "open",
  "full",
  "in_progress",
  "completed",
  "cancelled",
]);

// Shared by create and edit — the edit form submits the full record. `courseId`
// is supplied separately (route param on create; immutable on edit).
export const intakeFormSchema = z
  .object({
    season: intakeSeasonSchema,
    year: z.coerce.number().int().min(2020).max(2100),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    capacity: z.coerce.number().int().min(1).max(1000),
    status: intakeStatusSchema.default("scheduled"),
  })
  .refine((v) => v.endDate >= v.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export type IntakeFormInput = z.infer<typeof intakeFormSchema>;
