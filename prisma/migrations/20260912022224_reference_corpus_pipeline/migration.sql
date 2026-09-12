-- CreateEnum
CREATE TYPE "SourceQuality" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "EmbeddingState" AS ENUM ('PENDING', 'COMPLETE', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ProcessingState" ADD VALUE 'DISCOVERED';
ALTER TYPE "ProcessingState" ADD VALUE 'CLEANING';
ALTER TYPE "ProcessingState" ADD VALUE 'CLASSIFIED';
ALTER TYPE "ProcessingState" ADD VALUE 'CHUNKED';
ALTER TYPE "ProcessingState" ADD VALUE 'INDEXED';
ALTER TYPE "ProcessingState" ADD VALUE 'EMBEDDING_PENDING';

-- AlterTable
ALTER TABLE "ReferenceChunk" ADD COLUMN     "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "language" TEXT;

-- AlterTable
ALTER TABLE "ReferenceCitation" ADD COLUMN     "chapter" TEXT,
ADD COLUMN     "language" TEXT,
ADD COLUMN     "section" TEXT,
ADD COLUMN     "source" TEXT;

-- AlterTable
-- NOTE: the `processingState` default is deliberately NOT changed here.
-- PostgreSQL only permits a newly added enum value to be *used* once the
-- transaction that added it has committed, and Prisma runs a migration in a
-- single transaction. Setting the default to 'DISCOVERED' in this file fails
-- with 55P04 ("unsafe use of new value"). It is applied by the follow-up
-- migration 20260912023000_reference_processing_default instead.
ALTER TABLE "ReferenceDocument" ADD COLUMN     "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "cleanCharCount" INTEGER,
ADD COLUMN     "embeddingModel" TEXT,
ADD COLUMN     "embeddingState" "EmbeddingState" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "excludedReason" TEXT,
ADD COLUMN     "gutenbergId" TEXT,
ADD COLUMN     "quality" "SourceQuality",
ADD COLUMN     "sourceFileName" TEXT;

-- CreateIndex
CREATE INDEX "ReferenceChunk_categories_idx" ON "ReferenceChunk" USING GIN ("categories");

-- CreateIndex
CREATE INDEX "ReferenceChunk_language_idx" ON "ReferenceChunk"("language");

-- CreateIndex
CREATE INDEX "ReferenceDocument_quality_idx" ON "ReferenceDocument"("quality");

-- CreateIndex
CREATE INDEX "ReferenceDocument_gutenbergId_idx" ON "ReferenceDocument"("gutenbergId");

-- CreateIndex
CREATE INDEX "ReferenceDocument_categories_idx" ON "ReferenceDocument" USING GIN ("categories");
