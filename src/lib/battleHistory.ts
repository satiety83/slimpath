import { prisma } from '@/lib/prisma'
import { BattleType } from '@prisma/client'

export function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

export function getMondayOfISOWeek(year: number, week: number): Date {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const dayOfWeek = jan4.getUTCDay() || 7
  const monday = new Date(jan4)
  monday.setUTCDate(jan4.getUTCDate() - (dayOfWeek - 1) + (week - 1) * 7)
  return new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate(), 0, 0, 0, 0)
}

export function getCurrentMonday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return d
}

export interface HistoryEntry {
  userId: string
  name: string
  avatar: string | null
  rank: number
  progress: number
  points: number
  achieved: number
  weeklyTarget: number
}

export interface HistoryBattle {
  type: BattleType
  year: number
  period: number
  label: string
  entries: HistoryEntry[]
}

// ── Weekly ───────────────────────────────────────────────────────────────────

async function computeWeeklyBattle(weekStart: Date): Promise<HistoryEntry[]> {
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  weekEnd.setHours(23, 59, 59, 999)

  // Minimum Monday-to-Monday: baseline = last entry at or before weekStart (up to 8 days back),
  // end = last entry at or before next Monday. Weighing on other days is fine and counts.
  // Use end-of-day for nextMonday so entries added on that Monday (any time) are included.
  // nextMonday must be computed BEFORE the query so the fetch window includes Monday entries.
  const nextMonday = new Date(weekStart)
  nextMonday.setDate(nextMonday.getDate() + 7)
  nextMonday.setHours(23, 59, 59, 999)

  const users = await prisma.user.findMany({
    where: { isPublic: true },
    include: {
      goals: { where: { isActive: true, deletedAt: null }, take: 1 },
      entries: {
        where: { date: { lte: nextMonday } },
        orderBy: { date: 'desc' },
        take: 90,
      },
    },
  })

  function lastEntryAtOrBefore(
    entries: { weight: number; date: Date }[],
    refDate: Date,
    notBefore?: Date
  ): number | null {
    return [...entries]
      .filter((e) => {
        const t = e.date.getTime()
        if (t > refDate.getTime()) return false
        if (notBefore && t < notBefore.getTime()) return false
        return true
      })
      .sort((a, b) => b.date.getTime() - a.date.getTime())[0]?.weight ?? null
  }

  const results: Omit<HistoryEntry, 'rank' | 'points'>[] = []

  for (const user of users) {
    const goal = user.goals[0]
    if (!goal) continue

    const goalStartDate = new Date(goal.startDate)

    // Baseline: last entry at or before end of this Monday (within 8 days), or goal start weight.
    // Monday's own entry counts as the week's start weight.
    const endOfMonday = new Date(weekStart)
    endOfMonday.setHours(23, 59, 59, 999)
    let baseline: number | null
    if (goalStartDate >= weekStart) {
      baseline = goal.startWeight
    } else {
      const eightDaysAgo = new Date(weekStart)
      eightDaysAgo.setDate(eightDaysAgo.getDate() - 8)
      const windowStart = new Date(Math.max(eightDaysAgo.getTime(), goalStartDate.getTime()))
      baseline = lastEntryAtOrBefore(user.entries, endOfMonday, windowStart) ?? goal.startWeight
    }
    if (baseline === null) continue

    // End: last entry at or before next Monday (includes all days Mon–Mon)
    const endWeight = lastEntryAtOrBefore(user.entries, nextMonday, weekStart)
    if (endWeight === null) continue

    const lost = baseline - endWeight
    const progress =
      goal.weeklyTarget > 0
        ? Math.min(Math.max(Math.round((lost / goal.weeklyTarget) * 100), 0), 100)
        : 0

    results.push({
      userId: user.id,
      name: user.name,
      avatar: user.avatar ?? null,
      progress,
      achieved: Math.round(lost * 100) / 100,
      weeklyTarget: goal.weeklyTarget,
    })
  }

  results.sort((a, b) => b.progress - a.progress)

  return results.map((r, i) => ({
    ...r,
    rank: i + 1,
    points: r.progress >= 100 ? 1 : 0,
  }))
}

// ── Monthly ──────────────────────────────────────────────────────────────────

async function computeMonthlyBattle(year: number, month: number): Promise<HistoryEntry[]> {
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0)
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999)

  const users = await prisma.user.findMany({
    where: { isPublic: true },
    include: {
      goals: { where: { isActive: true, deletedAt: null }, take: 1 },
      entries: {
        where: { date: { lte: monthEnd } },
        orderBy: { date: 'desc' },
        take: 120,
      },
    },
  })

  const results: Omit<HistoryEntry, 'rank' | 'points'>[] = []

  for (const user of users) {
    const goal = user.goals[0]
    if (!goal) continue

    const hasEntryThisMonth = user.entries.some(
      (e) => e.date >= monthStart && e.date <= monthEnd
    )
    if (!hasEntryThisMonth) continue

    const endWeight = user.entries.find((e) => e.date <= monthEnd)?.weight ?? null
    if (endWeight === null) continue

    const goalStartDate = new Date(goal.startDate)
    const monthlyTarget = Math.round(goal.weeklyTarget * 4.33 * 10) / 10

    let baseline: number
    if (goalStartDate >= monthStart) {
      baseline = goal.startWeight
    } else {
      const fortyDaysAgo = new Date(monthStart)
      fortyDaysAgo.setDate(fortyDaysAgo.getDate() - 40)
      const baselineEntry = user.entries.find(
        (e) => e.date <= monthStart && e.date >= fortyDaysAgo
      )
      baseline = baselineEntry?.weight ?? goal.startWeight
    }

    const lost = baseline - endWeight
    const progress =
      monthlyTarget > 0
        ? Math.min(Math.max(Math.round((lost / monthlyTarget) * 100), 0), 100)
        : 0

    results.push({
      userId: user.id,
      name: user.name,
      avatar: user.avatar ?? null,
      progress,
      achieved: Math.round(lost * 100) / 100,
      weeklyTarget: monthlyTarget,
    })
  }

  results.sort((a, b) => b.progress - a.progress)

  return results.map((r, i) => ({
    ...r,
    rank: i + 1,
    points: r.progress >= 100 ? 10 : 0,
  }))
}

// ── Finalization ─────────────────────────────────────────────────────────────

async function finalizeWeekly(weekStart: Date): Promise<HistoryEntry[]> {
  const weekNum = getWeekNumber(weekStart)
  const year = weekStart.getFullYear()

  const entries = await computeWeeklyBattle(weekStart)

  await prisma.battleResult.deleteMany({
    where: { type: BattleType.WEEKLY, year, period: weekNum },
  })
  if (entries.length > 0) {
    await prisma.battleResult.createMany({
      data: entries.map((e) => ({
        userId: e.userId,
        type: BattleType.WEEKLY,
        year,
        period: weekNum,
        rank: e.rank,
        progress: e.progress,
        points: e.points,
      })),
      skipDuplicates: true,
    })
  }
  return entries
}

async function finalizeMonthly(year: number, month: number): Promise<HistoryEntry[]> {
  const entries = await computeMonthlyBattle(year, month)

  await prisma.battleResult.deleteMany({
    where: { type: BattleType.MONTHLY, year, period: month },
  })
  if (entries.length > 0) {
    await prisma.battleResult.createMany({
      data: entries.map((e) => ({
        userId: e.userId,
        type: BattleType.MONTHLY,
        year,
        period: month,
        rank: e.rank,
        progress: e.progress,
        points: e.points,
      })),
      skipDuplicates: true,
    })
  }
  return entries
}

// ── Public API ───────────────────────────────────────────────────────────────

export async function getWeeklyHistory(year: number, week: number): Promise<HistoryBattle> {
  const weekStart = getMondayOfISOWeek(year, week)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  weekEnd.setHours(23, 59, 59, 999)

  const now = new Date()
  const isPast = weekEnd < now

  const entries = isPast
    ? await finalizeWeekly(weekStart)
    : await computeWeeklyBattle(weekStart)

  return {
    type: BattleType.WEEKLY,
    year,
    period: week,
    label: `KW ${week} · ${year}`,
    entries,
  }
}

export async function getMonthlyHistory(year: number, month: number): Promise<HistoryBattle> {
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999)
  const now = new Date()
  const isPast = monthEnd < now

  const entries = isPast
    ? await finalizeMonthly(year, month)
    : await computeMonthlyBattle(year, month)

  const label = new Date(year, month - 1, 1).toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
  })

  return {
    type: BattleType.MONTHLY,
    year,
    period: month,
    label,
    entries,
  }
}

export async function getTotalPoints(): Promise<{ userId: string; totalPoints: number }[]> {
  const rows = await prisma.battleResult.groupBy({
    by: ['userId'],
    _sum: { points: true },
  })
  return rows.map((r) => ({ userId: r.userId, totalPoints: r._sum.points ?? 0 }))
}

/**
 * Finalize completed weeks/months.
 * The last 4 weeks and 2 months are always re-finalized (idempotent delete+recreate)
 * so stale data from previous code versions is automatically corrected.
 * Older periods break early once an existing record is found.
 */
export async function ensureRecentPeriodsFinalized(): Promise<void> {
  const now = new Date()
  const currentMonday = getCurrentMonday()

  // Check current week first — it may have just ended
  const currentWeekEnd = new Date(currentMonday)
  currentWeekEnd.setDate(currentWeekEnd.getDate() + 6)
  currentWeekEnd.setHours(23, 59, 59, 999)
  if (currentWeekEnd < now) {
    await finalizeWeekly(currentMonday)
  }

  // Walk backwards: always re-finalize the last 4 weeks, break early for older ones
  for (let w = 1; w <= 12; w++) {
    const weekStart = new Date(currentMonday)
    weekStart.setDate(weekStart.getDate() - w * 7)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 6)
    weekEnd.setHours(23, 59, 59, 999)
    if (weekEnd >= now) continue

    if (w <= 2) {
      // Always re-finalize the 2 most recent completed weeks to catch retroactive entries
      await finalizeWeekly(weekStart)
    } else {
      const weekNum = getWeekNumber(weekStart)
      const year = weekStart.getFullYear()
      const existing = await prisma.battleResult.count({
        where: { type: BattleType.WEEKLY, year, period: weekNum },
      })
      if (existing > 0) break
      await finalizeWeekly(weekStart)
    }
  }

  // Walk backwards: always re-finalize the last 2 months, break early for older ones
  for (let m = 1; m <= 3; m++) {
    const monthEnd = new Date(now.getFullYear(), now.getMonth() - m + 1, 0, 23, 59, 59, 999)
    if (monthEnd >= now) continue

    const year = monthEnd.getFullYear()
    const month = monthEnd.getMonth() + 1

    if (m <= 2) {
      await finalizeMonthly(year, month)
    } else {
      const existing = await prisma.battleResult.count({
        where: { type: BattleType.MONTHLY, year, period: month },
      })
      if (existing > 0) break
      await finalizeMonthly(year, month)
    }
  }
}
