import { prisma } from "@/shared/db/prismaClient";
import type {
  CourseIntake as PrismaIntake,
  CourseSession as PrismaSession,
} from "@prisma/client";
import type { CourseIntake, CourseSession, IntakeStatus } from "@/modules/education/types/schedule";

// Data access for CourseIntake / CourseSession. ONLY this layer imports `prisma`.

export interface CreateIntakeData {
  courseId: string;
  season: CourseIntake["season"];
  year: number;
  startDate: Date;
  endDate: Date;
  capacity: number;
  status: IntakeStatus;
}

export type UpdateIntakeData = Omit<CreateIntakeData, "courseId">;

function toIntake(row: PrismaIntake): CourseIntake {
  return {
    id: row.id,
    courseId: row.courseId,
    season: row.season,
    year: row.year,
    startDate: row.startDate,
    endDate: row.endDate,
    capacity: row.capacity,
    status: row.status,
  };
}

function toSession(row: PrismaSession): CourseSession {
  return {
    id: row.id,
    intakeId: row.intakeId,
    title: row.title,
    date: row.date,
    startTime: row.startTime,
    endTime: row.endTime,
  };
}

// --- Reads ---

/** Public calendar: not-yet-finished intakes that are visible to applicants. */
export async function findUpcomingIntakes(): Promise<CourseIntake[]> {
  const rows = await prisma.courseIntake.findMany({
    where: { status: { in: ["scheduled", "open"] }, endDate: { gte: new Date() } },
    orderBy: { startDate: "asc" },
  });
  return rows.map(toIntake);
}

/** All intakes for one course, soonest-first (admin schedule list). */
export async function findIntakesByCourse(courseId: string): Promise<CourseIntake[]> {
  const rows = await prisma.courseIntake.findMany({
    where: { courseId },
    orderBy: [{ year: "desc" }, { startDate: "desc" }],
  });
  return rows.map(toIntake);
}

export async function findIntakeById(id: string): Promise<CourseIntake | null> {
  const row = await prisma.courseIntake.findUnique({ where: { id } });
  return row ? toIntake(row) : null;
}

export async function findSessionsByIntake(intakeId: string): Promise<CourseSession[]> {
  const rows = await prisma.courseSession.findMany({
    where: { intakeId },
    orderBy: { date: "asc" },
  });
  return rows.map(toSession);
}

// --- Admin CRUD ---

export async function createIntake(data: CreateIntakeData): Promise<CourseIntake> {
  const row = await prisma.courseIntake.create({ data });
  return toIntake(row);
}

export async function updateIntake(id: string, data: UpdateIntakeData): Promise<CourseIntake> {
  const row = await prisma.courseIntake.update({ where: { id }, data });
  return toIntake(row);
}

export async function deleteIntake(id: string): Promise<void> {
  await prisma.courseIntake.delete({ where: { id } });
}
