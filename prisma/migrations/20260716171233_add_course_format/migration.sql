-- CreateEnum
CREATE TYPE "CourseFormat" AS ENUM ('in_person', 'online', 'hybrid');

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "format" "CourseFormat" NOT NULL DEFAULT 'in_person';
