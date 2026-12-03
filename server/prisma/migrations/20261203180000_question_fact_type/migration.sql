-- AlterEnum
ALTER TYPE "QuestionType" ADD VALUE 'FACT';

-- AlterTable
ALTER TABLE "Question" ADD COLUMN "factProjectorOrientation" TEXT;
