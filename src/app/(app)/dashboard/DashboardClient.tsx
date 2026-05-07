'use client'
import Link from 'next/link'
import { Scale, Target, Flame, TrendingDown, TrendingUp, Plus, ArrowRight } from 'lucide-react'
import { WeightChart } from '@/components/charts/WeightChart'
import { ProgressRing } from '@/components/charts/ProgressRing'
import {
  calcBMI, bmiCategory, calcProgress, calcExpectedWeight,
  daysLeft, formatWeight, getMotivation, formatDate
} from '@/lib/utils'

interface Props {
  user: { name: string; height: number | null; streak: number; lastEntry: Date | null; createdAt: Date } | null
  entries: { id: string; weight: number; date: string; note: string | null }[]
  activeGoal: {
    id: string; title: string; startWeight: number; targetWeight: number;
    currentWeight: number | null; startDate: string; targetDate: string
  } | null
  userName: string
}

export function DashboardClient({ user, entries, activeGoal, userName }: Props) {
  const latestWeight = entries[0]?.weight ?? null
  const previousWeight = entries[1]?.weight ?? null

  const weightDiff = latestWeight && previousWeight
    ? Math.round((latestWeight - previousWeight) * 10) / 10
    : null

  const bmi = latestWeight && user?.height ? calcBMI(latestWeight, user.height) : null
  const bmiInfo = bmi ? bmiCategory(bmi) : null

  const progress = activeGoal && latestWeight
    ? calcProgress(activeGoal.startWeight, activeGoal.targetWeight, latestWeight)
    : 0

  const expectedWeight = activeGoal
    ? calcExpectedWeight(
        activeGoal.startWeight,
        activeGoal.targetWeight,
        new Date(activeGoal.startDate),
        new Date(activeGoal.targetDate)
      )
    : null

  const onTrack = latestWeight && expectedWeight
    ? activeGoal!.targetWeight < activeGoal!.startWeight
      ? latestWeight <= expectedWeight
      : latestWeight >= expectedWeight
    : null

  const remaining = daysLeft(activeGoal ? new Date(activeGoal.targetDate) : new Date())
  const motivation = getMotivation(progress)

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Guten Morgen'
    if (h < 18) return 'Guten Tag'
    return 'Guten Abend'
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">
          {greeting()}, {userName.split(' ')[0]}!
        </h1>
        <p className="text-slate-400 mt-1">{motivation}</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Scale className="w-5 h-5 text-emerald-400" />}
          label="Aktuelles Gewicht"
          value={latestWeight ? formatWeight(latestWeight) : '—'}
          sub={
            weightDiff !== null
              ? weightDiff < 0
                ? `${weightDiff} kg seit letztem`
                : weightDiff > 0
                ? `+${weightDiff} kg seit letztem`
                : 'Gleich wie letztes Mal'
              : 'Noch kein Eintrag'
          }
          subColor={weightDiff !== null
            ? (activeGoal?.targetWeight ?? 0) < (activeGoal?.startWeight ?? 0)
              ? weightDiff < 0 ? 'text-emerald-400' : weightDiff > 0 ? 'text-red-400' : 'text-slate-400'
              : weightDiff > 0 ? 'text-emerald-400' : weightDiff < 0 ? 'text-red-400' : 'text-slate-400'
            : 'text-slate-400'
          }
        />

        <StatCard
          icon={<Flame className="w-5 h-5 text-orange-400" />}
          label="Streak"
          value={`${user?.streak ?? 0} Tage`}
          sub="Konsekutive Einträge"
        />

        {bmi && (
          <StatCard
            icon={<div className="w-5 h-5 text-blue-400 font-bold text-xs flex items-center">BMI</div>}
            label="BMI"
            value={bmi.toString()}
            sub={bmiInfo?.label ?? ''}
            subColor={bmiInfo?.color}
          />
        )}

        {activeGoal && (
          <StatCard
            icon={<Target className="w-5 h-5 text-purple-400" />}
            label="Tage bis Ziel"
            value={remaining.toString()}
            sub={activeGoal.title}
          />
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-white">Gewichtsverlauf</h2>
            <Link href="/weight" className="text-sm text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
              Alle <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <WeightChart
            entries={entries.slice(0, 30).map((e) => ({ date: e.date, weight: e.weight }))}
            targetWeight={activeGoal?.targetWeight}
          />
        </div>

        {/* Goal Progress */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <h2 className="font-semibold text-white mb-4">Ziel-Fortschritt</h2>
          {activeGoal ? (
            <div className="flex flex-col items-center gap-4">
              <ProgressRing
                progress={progress}
                size={130}
                label={`${progress}%`}
                sublabel="erreicht"
              />
              <div className="w-full space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Start</span>
                  <span className="text-white font-medium">{formatWeight(activeGoal.startWeight)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Aktuell</span>
                  <span className="text-white font-medium">{latestWeight ? formatWeight(latestWeight) : '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Ziel</span>
                  <span className="text-emerald-400 font-medium">{formatWeight(activeGoal.targetWeight)}</span>
                </div>
                {expectedWeight && (
                  <div className="flex justify-between border-t border-slate-700 pt-2 mt-2">
                    <span className="text-slate-400">Plan heute</span>
                    <span className={`font-medium flex items-center gap-1 ${onTrack ? 'text-emerald-400' : 'text-yellow-400'}`}>
                      {onTrack ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                      {formatWeight(expectedWeight)}
                    </span>
                  </div>
                )}
              </div>
              <div className={`w-full text-center text-xs py-2 rounded-lg ${
                onTrack === null ? 'bg-slate-700 text-slate-400' :
                onTrack ? 'bg-emerald-500/15 text-emerald-400' : 'bg-yellow-500/15 text-yellow-400'
              }`}>
                {onTrack === null ? 'Ziel tracken' : onTrack ? '✓ Im Plan' : '↑ Etwas hinter dem Plan'}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 text-center">
              <Target className="w-10 h-10 text-slate-600 mb-3" />
              <p className="text-slate-400 text-sm mb-4">Noch kein aktives Ziel</p>
              <Link
                href="/goals"
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Ziel erstellen
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Quick Log */}
      <div className="bg-gradient-to-r from-emerald-600/10 to-blue-600/10 border border-emerald-500/20 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-white">Gewicht eintragen</h3>
            <p className="text-slate-400 text-sm mt-0.5">
              {user?.lastEntry
                ? `Letzter Eintrag: ${formatDate(user.lastEntry)}`
                : 'Noch kein Eintrag – starte jetzt!'}
            </p>
          </div>
          <Link
            href="/weight"
            className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-medium transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Eintragen
          </Link>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon, label, value, sub, subColor = 'text-slate-400'
}: {
  icon: React.ReactNode; label: string; value: string; sub: string; subColor?: string
}) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 bg-slate-700 rounded-lg flex items-center justify-center">
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
      <p className="text-xs text-slate-400 mt-0.5">{label}</p>
      <p className={`text-xs mt-1 ${subColor}`}>{sub}</p>
    </div>
  )
}
