import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { requireRole } from "@/shared/auth/session";
import * as courseService from "@/modules/education/services/courseService";
import { NotFoundError } from "@/modules/education/constants/errors";
import IntakeForm from "@/modules/education/components/admin/IntakeForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New intake · Admin" };

interface PageProps {
  params: { id: string };
}

export default async function NewIntakePage({ params: { id } }: PageProps) {
  await requireRole("admin");

  const course = await courseService.getCourse(id).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!course) notFound();

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/admin/courses/${id}/intakes`}
          className="text-sm font-medium text-brand-forest hover:text-brand-700"
        >
          ← Back to intakes
        </Link>
        <h1 className="mt-3 font-serif text-3xl text-stone-900 sm:text-4xl">New intake</h1>
        <p className="mt-2 text-stone-600">A scheduled offering of {course.name}.</p>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <IntakeForm mode="create" courseId={id} />
      </div>
    </div>
  );
}
