-- Add weeklyTarget to goals, drop unused type column
ALTER TABLE "goals" ADD COLUMN "weeklyTarget" DOUBLE PRECISION NOT NULL DEFAULT 0.5;

-- Remove type column (no longer needed)
ALTER TABLE "goals" DROP COLUMN IF EXISTS "type";

-- Drop GoalType enum if it exists
DROP TYPE IF EXISTS "GoalType";
