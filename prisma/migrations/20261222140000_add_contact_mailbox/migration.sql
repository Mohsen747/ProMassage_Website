-- Contact mailbox (additive only). Preview and Production share one database,
-- so nothing existing is renamed or dropped: code deployed before this change
-- keeps working after the migration is applied.

-- AlterTable: new nullable columns only.
ALTER TABLE "ContactMessage" ADD COLUMN "replyToken" TEXT,
ADD COLUMN "starredAt" TIMESTAMP(3),
ADD COLUMN "trashedAt" TIMESTAMP(3);

-- Backfill: every existing conversation gets an unguessable reply token
-- (gen_random_uuid() is built in since PostgreSQL 13; 122 random bits, hex).
UPDATE "ContactMessage"
SET "replyToken" = replace(gen_random_uuid()::text, '-', '')
WHERE "replyToken" IS NULL;

-- CreateTable
CREATE TABLE "ContactMessageInbound" (
    "id" TEXT NOT NULL,
    "contactMessageId" TEXT NOT NULL,
    "providerEmailId" TEXT NOT NULL,
    "fromEmail" TEXT NOT NULL,
    "fromName" TEXT,
    "subject" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContactMessageInbound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactMessageDraft" (
    "id" TEXT NOT NULL,
    "contactMessageId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContactMessageDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContactMessage_replyToken_key" ON "ContactMessage"("replyToken");

-- CreateIndex
CREATE UNIQUE INDEX "ContactMessageInbound_providerEmailId_key" ON "ContactMessageInbound"("providerEmailId");

-- CreateIndex
CREATE INDEX "ContactMessageInbound_contactMessageId_idx" ON "ContactMessageInbound"("contactMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "ContactMessageDraft_contactMessageId_key" ON "ContactMessageDraft"("contactMessageId");

-- AddForeignKey
ALTER TABLE "ContactMessageInbound" ADD CONSTRAINT "ContactMessageInbound_contactMessageId_fkey" FOREIGN KEY ("contactMessageId") REFERENCES "ContactMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactMessageDraft" ADD CONSTRAINT "ContactMessageDraft_contactMessageId_fkey" FOREIGN KEY ("contactMessageId") REFERENCES "ContactMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
