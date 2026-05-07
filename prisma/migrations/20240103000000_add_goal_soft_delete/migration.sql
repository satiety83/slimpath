-- Add soft-delete column to goals
ALTER TABLE "goals" ADD COLUMN "deletedAt" TIMESTAMP(3);
