import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import * as courseService from "@/modules/education/services/courseService";
import * as scheduleService from "@/modules/education/services/scheduleService";
import { NotFoundError } from "@/modules/education/constants/errors";
import StatusBadge from "@/modules/education/components/account/StatusBadge";
import IntakeDeleteButton from "@/modules/education/components/admin/IntakeDeleteButton";
import { INTAKE_STATUS_META, formatDate } from "@/modules/education/components/account/statusMeta";
import Button from "@/components/ui/Button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Intakes · Admin" };

interface PageProps {
  params: { id: string };
}

export default async function CourseIntakesPage({ params: { id } }: PageProps) {
  await requireRole("admin");

  const course = await courseService.getCourse(id).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!course) notFound();

  const intakes = await scheduleService.getIntakesForCourse(id);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/admin/courses/${id}`}
          className="text-sm font-medium text-brand-forest hover:text-brand-700"
        >
          ← Back to course
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">Intakes</h1>
            <p className="mt-2 text-stone-600">
              Scheduled offerings of {course.name}.
            </p>
          </div>
          <Button href={`/admin/courses/${id}/intakes/new`} variant="primary">
            + New intake
          </Button>
        </div>
      </div>

      {intakes.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          No intakes scheduled yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 text-left text-stone-500">
                <th className="px-5 py-3 font-medium">Intake</th>
                <th className="px-5 py-3 font-medium">Start</th>
                <th className="px-5 py-3 font-medium">End</th>
                <th className="px-5 py-3 font-medium">Capacity</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {intakes.map((intake) => (
                <tr key={intake.id} className="text-stone-700">
                  <td className="px-5 py-3 font-medium text-stone-900 whitespace-nowrap">
                    {intake.season} {intake.year}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">{formatDate(intake.startDate)}</td>
                  <td className="px-5 py-3 whitespace-nowrap">{formatDate(intake.endDate)}</td>
                  <td className="px-5 py-3">{intake.capacity}</td>
                  <td className="px-5 py-3">
                    <StatusBadge {...INTAKE_STATUS_META[intake.status]} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-4">
                      <Link
                        href={`/admin/courses/${id}/intakes/${intake.id}`}
                        className="text-sm font-medium text-brand-forest hover:text-brand-700"
                      >
                        Edit
                      </Link>
                      <IntakeDeleteButton intakeId={intake.id} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
