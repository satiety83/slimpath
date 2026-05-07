import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { calcProgress } from '@/lib/utils'
import { getTotalPoints, ensureRecentPeriodsFinalized } from '@/lib/battleHistory'

function getWeekStart(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return d
}

function getMonthStart(): Date {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0)
}

/** Entry recorded on the exact calendar day of targetDate */
function weightOnDay(entries: { weight: number; date: Date }[], targetDate: Date): number | null {
  const y = targetDate.getFullYear()
  const m = targetDate.getMonth()
  const d = targetDate.getDate()
  const entry = entries.find((e) => {
    return e.date.getFullYear() === y && e.date.getMonth() === m && e.date.getDate() === d
  })
  return entry?.weight ?? null
}

/** Most recent entry at or before refDate */
function weightAtOrBefore(
  entries: { weight: number; date: Date }[],
  refDate: Date,
): number | null {
  return [...entries]
    .filter((e) => e.date.getTime() <= refDate.getTime())
    .sort((a, b) => b.date.getTime() - a.date.getTime())[0]?.weight ?? null
}

function clamp(v: number) {
  return Math.min(Math.max(Math.round(v), 0), 100)
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const now = new Date()
  const weekStart = getWeekStart()
  const monthStart = getMonthStart()

  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  weekEnd.setHours(23, 59, 59, 999)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)

  // Week/month not yet closed → live points, no DB entry yet → safe to add without double-counting
  const weekLive = weekEnd >= now
  const monthLive = monthEnd >= now

  await ensureRecentPeriodsFinalized()
  const pointsData = await getTotalPoints()
  const pointsMap = new Map(pointsData.map((p) => [p.userId, p.totalPoints]))

  const users = await prisma.user.findMany({
    where: { isPublic: true },
    include: {
      goals: {
        where: { isActive: true, deletedAt: null },
        take: 1,
      },
      // Fetch enough entries to cover current week + month start
      entries: {
        orderBy: { date: 'desc' },
        take: 90,
      },
    },
    orderBy: { createdAt: 'asc' },
  })

  const community = users.map((user) => {
    const activeGoal = user.goals[0]
    const entries = user.entries // already sorted desc by date

    const currentWeight = entries[0]?.weight ?? activeGoal?.currentWeight ?? null

    // ── Overall progress ────────────────────────────────────────────
    let overallProgress = 0
    let goalTitle: string | null = null
    let targetDate: Date | null = null

    if (activeGoal && currentWeight !== null) {
      overallProgress = calcProgress(activeGoal.startWeight, activeGoal.targetWeight, currentWeight)
      goalTitle = activeGoal.title
      targetDate = activeGoal.targetDate
    }

    // ── Weekly battle ────────────────────────────────────────────────
    let weeklyProgress = 0
    let weeklyHit = false
    let weeklyAchieved: number | null = null
    let weeklyTarget = 0

    if (activeGoal && currentWeight !== null) {
      weeklyTarget = activeGoal.weeklyTarget
      const goalStart = new Date(activeGoal.startDate)

      // Baseline = last entry at or before this Monday (up to 8 days back).
      // If goal started this week use goalStartWeight as baseline.
      let weekStartWeight: number | null
      if (goalStart >= weekStart) {
        weekStartWeight = activeGoal.startWeight
      } else {
        const endOfMonday = new Date(weekStart)
        endOfMonday.setHours(23, 59, 59, 999)
        const eightDaysAgo = new Date(weekStart)
        eightDaysAgo.setDate(eightDaysAgo.getDate() - 8)
        const windowStart = new Date(Math.max(eightDaysAgo.getTime(), goalStart.getTime()))
        const inWindow = entries.filter(
          (e) => e.date.getTime() >= windowStart.getTime() && e.date.getTime() <= endOfMonday.getTime()
        )
        weekStartWeight = weightAtOrBefore(inWindow, endOfMonday) ?? activeGoal.startWeight
      }

      if (weekStartWeight !== null) {
        const lost = weekStartWeight - currentWeight
        weeklyProgress = weeklyTarget > 0 ? clamp((lost / weeklyTarget) * 100) : 0
        weeklyHit = lost >= weeklyTarget
        weeklyAchieved = Math.round(lost * 100) / 100
      }
    }

    // ── Monthly battle ───────────────────────────────────────────────
    let monthlyProgress = 0
    let monthlyHit = false
    let monthlyAchieved: number | null = null
    let monthlyTarget = 0

    if (activeGoal && currentWeight !== null) {
      monthlyTarget = Math.round(activeGoal.weeklyTarget * 4.33 * 10) / 10
      const goalStartDate = new Date(activeGoal.startDate)

      let monthStartWeight: number | null
      if (goalStartDate >= monthStart) {
        monthStartWeight = activeGoal.startWeight
      } else {
        const fortyDaysAgo = new Date(monthStart)
        fortyDaysAgo.setDate(fortyDaysAgo.getDate() - 40)
        const inWindow = entries.filter(
          (e) => e.date.getTime() >= fortyDaysAgo.getTime() && e.date.getTime() <= monthStart.getTime()
        )
        monthStartWeight = weightAtOrBefore(inWindow, monthStart) ?? activeGoal.startWeight
      }

      if (monthStartWeight !== null) {
        const lost = monthStartWeight - currentWeight
        monthlyProgress = monthlyTarget > 0 ? clamp((lost / monthlyTarget) * 100) : 0
        monthlyHit = lost >= monthlyTarget
        monthlyAchieved = Math.round(lost * 100) / 100
      }
    }

    // ── Days active ──────────────────────────────────────────────────
    const daysActive = Math.floor(
      (Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)
    )

    return {
      id: user.id,
      name: user.name,
      avatar: user.avatar ?? null,
      streak: user.streak,
      daysActive,
      // Overall
      overallProgress,
      goalTitle,
      targetDate,
      hasGoal: !!activeGoal,
      entryCount: entries.length,
      // Battle – percentages, achieved kg (no absolute weights), and targets
      weeklyProgress,
      weeklyHit,
      weeklyAchieved,
      weeklyTarget,
      monthlyProgress,
      monthlyHit,
      monthlyAchieved,
      monthlyTarget,
      totalPoints: (pointsMap.get(user.id) ?? 0)
        + (weeklyHit && weekLive ? 1 : 0)
        + (monthlyHit && monthLive ? 10 : 0),
    }
  })

  // Sort by weekly battle progress first (most active), then overall
  community.sort((a, b) => {
    if (!a.hasGoal && b.hasGoal) return 1
    if (a.hasGoal && !b.hasGoal) return -1
    return b.weeklyProgress - a.weeklyProgress || b.overallProgress - a.overallProgress
  })

  return NextResponse.json(community)
}
