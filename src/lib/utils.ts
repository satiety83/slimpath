import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calcBMI(weight: number, heightCm: number): number {
  const heightM = heightCm / 100
  return Math.round((weight / (heightM * heightM)) * 10) / 10
}

export function bmiCategory(bmi: number): { label: string; color: string } {
  if (bmi < 18.5) return { label: 'Untergewicht', color: 'text-blue-400' }
  if (bmi < 25) return { label: 'Normalgewicht', color: 'text-emerald-400' }
  if (bmi < 30) return { label: 'Übergewicht', color: 'text-yellow-400' }
  return { label: 'Adipositas', color: 'text-red-400' }
}

export function calcProgress(
  startWeight: number,
  targetWeight: number,
  currentWeight: number
): number {
  if (startWeight === targetWeight) return 100
  const total = Math.abs(startWeight - targetWeight)
  const done = Math.abs(startWeight - currentWeight)
  const progress = (done / total) * 100
  return Math.min(Math.max(Math.round(progress), 0), 100)
}

export function calcExpectedWeight(
  startWeight: number,
  targetWeight: number,
  startDate: Date,
  targetDate: Date,
  checkDate: Date = new Date()
): number {
  const totalDays = (targetDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
  const elapsed = (checkDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
  const fraction = Math.min(Math.max(elapsed / totalDays, 0), 1)
  const expected = startWeight + (targetWeight - startWeight) * fraction
  return Math.round(expected * 10) / 10
}

export function daysLeft(targetDate: Date): number {
  const now = new Date()
  const diff = targetDate.getTime() - now.getTime()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function formatWeight(weight: number): string {
  return `${weight.toFixed(1)} kg`
}

export function getMotivation(progress: number): string {
  if (progress >= 100) return '🎉 Ziel erreicht! Unglaubliche Leistung!'
  if (progress >= 75) return '💪 Fast geschafft! Du bist unaufhaltbar!'
  if (progress >= 50) return '🔥 Halbzeit! Du bist auf dem besten Weg!'
  if (progress >= 25) return '⚡ Super Fortschritt! Weiter so!'
  if (progress >= 10) return '🌱 Der erste Schritt ist getan. Bleib dran!'
  return '🚀 Jede Reise beginnt mit einem Schritt. Du schaffst das!'
}

export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function formatShortDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: 'short' })
}

// ── Battle helpers ────────────────────────────────────────────────────────────

/** Monday 00:00 of the week containing `date` */
export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

/** First day of the month of `date` */
export function getMonthStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0)
}

/** Sunday 23:59 of the week containing `date` */
export function getWeekEnd(date: Date = new Date()): Date {
  const start = getWeekStart(date)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  return end
}

/** Last day of the month of `date` */
export function getMonthEnd(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999)
}

export interface WeightEntry {
  id: string
  weight: number
  date: string
  note: string | null
}

/**
 * Find the most recent entry at or before refDate.
 * Optional notBefore limits how far back to look (entries older than notBefore are ignored).
 * Returns null when no qualifying entry exists — callers decide the fallback.
 */
export function weightAtOrBefore(
  entries: WeightEntry[],
  refDate: Date,
  notBefore?: Date
): number | null {
  const sorted = [...entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )
  const found = sorted.find((e) => {
    const t = new Date(e.date).getTime()
    if (t > refDate.getTime()) return false
    if (notBefore && t < notBefore.getTime()) return false
    return true
  })
  return found?.weight ?? null
}

export interface BattleStats {
  startWeight: number | null  // weight at start of period
  currentWeight: number | null
  targetLoss: number           // how many kg should be lost this period
  achieved: number             // how many kg actually lost (can be negative)
  progress: number             // 0-100
  daysLeft: number
  hit: boolean                 // target achieved?
  label: string                // "KW 16" or "April 2024"
}

/** Calculate weekly battle stats.
 *  Pass goalStartDate + goalStartWeight so that users who started their
 *  goal this week get the correct baseline (instead of falling back to 0). */
export function calcWeeklyBattle(
  entries: WeightEntry[],
  weeklyTarget: number,
  goalStartDate?: Date | string,
  goalStartWeight?: number
): BattleStats {
  const weekStart = getWeekStart()
  const weekEnd = getWeekEnd()
  const now = new Date()

  const sorted = [...entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )
  const currentWeight = sorted[0]?.weight ?? null

  // Baseline = last entry at or before this Monday (up to 8 days back).
  // If goal started this week use goalStartWeight as baseline.
  const goalStart = goalStartDate ? new Date(goalStartDate) : null
  let startWeight: number | null

  if (goalStart !== null && goalStart >= weekStart && goalStartWeight !== undefined) {
    startWeight = goalStartWeight
  } else {
    const endOfMonday = new Date(weekStart)
    endOfMonday.setHours(23, 59, 59, 999)
    const eightDaysAgo = new Date(weekStart)
    eightDaysAgo.setDate(eightDaysAgo.getDate() - 8)
    const windowStart = goalStart
      ? new Date(Math.max(eightDaysAgo.getTime(), goalStart.getTime()))
      : eightDaysAgo
    startWeight = weightAtOrBefore(entries, endOfMonday, windowStart)
    if (startWeight === null && goalStartWeight !== undefined) {
      startWeight = goalStartWeight
    }
  }

  const achieved = startWeight !== null && currentWeight !== null
    ? Math.round((startWeight - currentWeight) * 100) / 100
    : 0

  const progress = weeklyTarget > 0
    ? Math.min(Math.max(Math.round((achieved / weeklyTarget) * 100), 0), 100)
    : 0

  const msLeft = weekEnd.getTime() - now.getTime()
  const dLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)))

  const weekNum = getWeekNumber(weekStart)

  return {
    startWeight,
    currentWeight,
    targetLoss: weeklyTarget,
    achieved,
    progress,
    daysLeft: dLeft,
    hit: achieved >= weeklyTarget,
    label: `KW ${weekNum}`,
  }
}

/** Calculate monthly battle stats.
 *  Pass goalStartDate + goalStartWeight so that users who started their
 *  goal this month get the correct baseline (instead of falling back to 0). */
export function calcMonthlyBattle(
  entries: WeightEntry[],
  weeklyTarget: number,
  goalStartDate?: Date | string,
  goalStartWeight?: number
): BattleStats {
  const monthStart = getMonthStart()
  const monthEnd = getMonthEnd()
  const now = new Date()
  const monthlyTarget = Math.round(weeklyTarget * 4.33 * 10) / 10

  const sorted = [...entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )
  const currentWeight = sorted[0]?.weight ?? null

  // Monthly battle baseline: look back up to 40 days from the 1st so we can
  // use a late-previous-month entry but nothing older than ~6 weeks.
  const gsd = goalStartDate ? new Date(goalStartDate) : null
  let startWeight: number | null
  if (gsd !== null && goalStartWeight !== undefined && gsd >= monthStart) {
    // Goal started this month – use the goal's startWeight as monthly baseline
    startWeight = goalStartWeight
  } else {
    const fortyDaysAgo = new Date(monthStart)
    fortyDaysAgo.setDate(fortyDaysAgo.getDate() - 40)
    startWeight = weightAtOrBefore(entries, monthStart, fortyDaysAgo)
    if (startWeight === null && goalStartWeight !== undefined) {
      startWeight = goalStartWeight
    }
  }

  const achieved = startWeight !== null && currentWeight !== null
    ? Math.round((startWeight - currentWeight) * 100) / 100
    : 0

  const progress = monthlyTarget > 0
    ? Math.min(Math.max(Math.round((achieved / monthlyTarget) * 100), 0), 100)
    : 0

  const msLeft = monthEnd.getTime() - now.getTime()
  const dLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)))

  const monthName = monthStart.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })

  return {
    startWeight,
    currentWeight,
    targetLoss: monthlyTarget,
    achieved,
    progress,
    daysLeft: dLeft,
    hit: achieved >= monthlyTarget,
    label: monthName,
  }
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

/** Week-by-week plan: expected weight per week from goal start */
export interface WeekPlan {
  weekNum: number
  weekStart: Date
  expectedWeight: number
  actualWeight: number | null
  achieved: boolean | null  // null = future, true = hit, false = missed
}

export function calcWeekPlan(
  startWeight: number,
  weeklyTarget: number,
  startDate: Date,
  entries: WeightEntry[],
  totalWeeks: number
): WeekPlan[] {
  const plan: WeekPlan[] = []
  const isLosing = weeklyTarget > 0
  const planOrigin = getWeekStart(new Date(startDate))

  for (let w = 0; w < totalWeeks; w++) {
    const weekStart = new Date(planOrigin)
    weekStart.setDate(weekStart.getDate() + w * 7)

    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 6)
    weekEnd.setHours(23, 59, 59, 999)

    const expectedWeight = Math.round((startWeight - weeklyTarget * (w + 1)) * 10) / 10

    // Find entries within this week
    const weekEntries = entries.filter((e) => {
      const d = new Date(e.date)
      return d >= weekStart && d <= weekEnd
    })

    const now = new Date()
    const isFuture = weekEnd > now

    let actualWeight: number | null = null
    let achieved: boolean | null = null

    if (!isFuture) {
      const allBefore = [...entries]
        .filter((e) => new Date(e.date) <= weekEnd)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      actualWeight = allBefore[0]?.weight ?? null

      if (actualWeight !== null) {
        // Week-by-week comparison: did you lose enough THIS week?
        // Find last entry before this week started (end of previous week)
        let prevBaseline: number = startWeight
        if (w > 0) {
          const prevWeekEnd = new Date(weekStart)
          prevWeekEnd.setSeconds(prevWeekEnd.getSeconds() - 1)
          const prevEntries = [...entries]
            .filter((e) => new Date(e.date) <= prevWeekEnd)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
          prevBaseline = prevEntries[0]?.weight ?? startWeight
        }
        const weeklyLoss = prevBaseline - actualWeight
        achieved = isLosing ? weeklyLoss >= weeklyTarget : weeklyLoss <= -weeklyTarget
      }
    } else if (weekStart <= now) {
      // Current week – show current weight
      const allBefore = [...entries]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      actualWeight = allBefore[0]?.weight ?? null
    }

    plan.push({
      weekNum: getWeekNumber(weekStart),
      weekStart,
      expectedWeight,
      actualWeight,
      achieved,
    })
  }

  return plan
}
