import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import * as scheduleService from "@/modules/education/services/scheduleService";
import { NotFoundError } from "@/modules/education/constants/errors";
import IntakeForm, { type IntakeFormValues } from "@/modules/education/components/admin/IntakeForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit intake · Admin" };

interface PageProps {
  params: { id: string; intakeId: string };
}

/** Date → the YYYY-MM-DD value an <input type="date"> expects. */
function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default async function EditIntakePage({ params: { id, intakeId } }: PageProps) {
  await requireRole("admin");

  const intake = await scheduleService.getIntake(intakeId).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  // 404 if the intake is missing or does not belong to this course.
  if (!intake || intake.courseId !== id) notFound();

  const defaults: IntakeFormValues = {
    season: intake.season,
    year: intake.year,
    startDate: toDateInputValue(intake.startDate),
    endDate: toDateInputValue(intake.endDate),
    capacity: intake.capacity,
    status: intake.status,
  };

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/admin/courses/${id}/intakes`}
          className="text-sm font-medium text-brand-forest hover:text-brand-700"
        >
          ← Back to intakes
        </Link>
        <h1 className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">
          Edit intake — {intake.season} {intake.year}
        </h1>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <IntakeForm mode="edit" courseId={id} intakeId={intake.id} defaults={defaults} />
      </div>
    </div>
  );
}
