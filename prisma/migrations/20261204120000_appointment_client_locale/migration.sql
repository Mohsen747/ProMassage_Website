-- Additive only: the language the client booked in, so emails sent later
-- (e.g. an admin cancelling by phone) reach them in that language.
-- Existing rows get 'en'. No data is changed or removed.

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "clientLocale" TEXT NOT NULL DEFAULT 'en';
