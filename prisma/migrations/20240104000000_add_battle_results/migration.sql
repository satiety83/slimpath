-- CreateEnum
CREATE TYPE "BattleType" AS ENUM ('WEEKLY', 'MONTHLY');

-- CreateTable
CREATE TABLE "battle_results" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "BattleType" NOT NULL,
    "year" INTEGER NOT NULL,
    "period" INTEGER NOT NULL,
    "rank" INTEGER NOT NULL,
    "progress" DOUBLE PRECISION NOT NULL,
    "points" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "battle_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "battle_results_userId_type_year_period_key" ON "battle_results"("userId", "type", "year", "period");

-- CreateIndex
CREATE INDEX "battle_results_type_year_period_idx" ON "battle_results"("type", "year", "period");

-- AddForeignKey
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
