-- AlterTable
-- Applied separately from 20260912022224_reference_corpus_pipeline because
-- PostgreSQL will not let a newly added enum value be used in the same
-- transaction that added it (error 55P04). By the time this runs, 'DISCOVERED'
-- is committed and can safely be referenced as a column default.
ALTER TABLE "ReferenceDocument" ALTER COLUMN "processingState" SET DEFAULT 'DISCOVERED';
