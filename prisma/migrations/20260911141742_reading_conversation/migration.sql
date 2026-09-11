-- CreateEnum
CREATE TYPE "ReadingMessageRole" AS ENUM ('USER', 'RUYA');

-- AlterTable
ALTER TABLE "Dream" ADD COLUMN     "intent" TEXT,
ADD COLUMN     "topics" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "ReadingMessage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dreamId" TEXT NOT NULL,
    "role" "ReadingMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "citations" JSONB,
    "provider" TEXT,
    "model" TEXT,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReadingMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReadingMessage_dreamId_createdAt_idx" ON "ReadingMessage"("dreamId", "createdAt");

-- CreateIndex
CREATE INDEX "ReadingMessage_userId_createdAt_idx" ON "ReadingMessage"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "ReadingMessage" ADD CONSTRAINT "ReadingMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReadingMessage" ADD CONSTRAINT "ReadingMessage_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "Dream"("id") ON DELETE CASCADE ON UPDATE CASCADE;
