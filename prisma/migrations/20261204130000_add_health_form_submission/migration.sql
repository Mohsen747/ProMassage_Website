-- Additive only: a new table for client health intake forms. No existing
-- table or row is changed.

-- CreateEnum
CREATE TYPE "HealthFormStatus" AS ENUM ('new', 'reviewed');

-- CreateTable
CREATE TABLE "HealthFormSubmission" (
    "id" TEXT NOT NULL,
    "formVersion" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "answers" JSONB NOT NULL,
    "consentGiven" BOOLEAN NOT NULL,
    "signatureName" TEXT NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL,
    "status" "HealthFormStatus" NOT NULL DEFAULT 'new',
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HealthFormSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HealthFormSubmission_status_idx" ON "HealthFormSubmission"("status");

-- CreateIndex
CREATE INDEX "HealthFormSubmission_createdAt_idx" ON "HealthFormSubmission"("createdAt");

-- CreateIndex
CREATE INDEX "HealthFormSubmission_email_idx" ON "HealthFormSubmission"("email");

-- AddForeignKey
ALTER TABLE "HealthFormSubmission" ADD CONSTRAINT "HealthFormSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
