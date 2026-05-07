'use client'
import { useState, useEffect, useCallback } from 'react'
import { Users, Flame, Trophy, Swords, TrendingDown, ChevronLeft, ChevronRight, Star, Medal } from 'lucide-react'
import { ProgressRing } from '@/components/charts/ProgressRing'
import { formatDate } from '@/lib/utils'

interface CommunityUser {
  id: string
  name: string
  avatar: string | null
  streak: number
  daysActive: number
  overallProgress: number
  goalTitle: string | null
  targetDate: string | null
  hasGoal: boolean
  entryCount: number
  weeklyProgress: number
  weeklyHit: boolean
  weeklyAchieved: number | null
  weeklyTarget: number
  monthlyProgress: number
  monthlyHit: boolean
  monthlyAchieved: number | null
  monthlyTarget: number
  totalPoints: number
}

interface HistoryEntry {
  userId: string
  name: string
  avatar: string | null
  rank: number
  progress: number
  points: number
  achieved: number
  weeklyTarget: number
}

interface HistoryBattle {
  type: string
  year: number
  period: number
  label: string
  entries: HistoryEntry[]
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

function getCurrentMonday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return d
}

const medalEmoji = ['🥇', '🥈', '🥉']

function rankIcon(rank: number) {
  if (rank === 1) return <span className="text-lg">🥇</span>
  if (rank === 2) return <span className="text-lg">🥈</span>
  if (rank === 3) return <span className="text-lg">🥉</span>
  if (rank <= 10) return <Star className="w-4 h-4 text-yellow-400" />
  return <span className="text-slate-500 text-sm">{rank}.</span>
}

function Avatar({ user, size = 'md' }: { user: { name: string; avatar: string | null }; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-8 h-8 text-xs'
  if (user.avatar) {
    return <img src={user.avatar} alt={user.name} className={`${cls} rounded-full object-cover flex-shrink-0`} />
  }
  return (
    <div className={`${cls} bg-slate-700 rounded-full flex items-center justify-center font-bold text-slate-300 flex-shrink-0`}>
      {user.name.charAt(0).toUpperCase()}
    </div>
  )
}

type MainTab = 'battles' | 'archive' | 'points'
type SortMode = 'weekly' | 'monthly' | 'overall'
type ArchiveType = 'weekly' | 'monthly'

export default function CommunityPage() {
  const [users, setUsers] = useState<CommunityUser[]>([])
  const [loading, setLoading] = useState(true)
  const [mainTab, setMainTab] = useState<MainTab>('battles')
  const [sort, setSort] = useState<SortMode>('weekly')

  // Archive state
  const [archiveType, setArchiveType] = useState<ArchiveType>('weekly')
  const [archiveYear, setArchiveYear] = useState(getCurrentMonday().getFullYear())
  const [archivePeriod, setArchivePeriod] = useState(getWeekNumber(getCurrentMonday()))
  const [archiveBattle, setArchiveBattle] = useState<HistoryBattle | null>(null)
  const [archiveLoading, setArchiveLoading] = useState(false)

  const currentMonday = getCurrentMonday()
  const currentWeekLabel = `KW ${getWeekNumber(currentMonday)}`
  const currentMonthLabel = new Date().toLocaleDateString('de-DE', { month: 'long' })

  useEffect(() => {
    fetch('/api/community')
      .then((r) => r.json())
      .then((data) => { setUsers(data); setLoading(false) })
  }, [])

  const loadArchive = useCallback(async () => {
    setArchiveLoading(true)
    setArchiveBattle(null)
    const res = await fetch(
      `/api/community/history?type=${archiveType}&year=${archiveYear}&period=${archivePeriod}`
    )
    if (res.ok) setArchiveBattle(await res.json())
    setArchiveLoading(false)
  }, [archiveType, archiveYear, archivePeriod])

  useEffect(() => {
    if (mainTab === 'archive') loadArchive()
  }, [mainTab, loadArchive])

  function prevPeriod() {
    if (archiveType === 'weekly') {
      const monday = getMondayOfISOWeek(archiveYear, archivePeriod)
      monday.setDate(monday.getDate() - 7)
      setArchiveYear(monday.getFullYear())
      setArchivePeriod(getWeekNumber(monday))
    } else {
      if (archivePeriod === 1) { setArchiveYear(archiveYear - 1); setArchivePeriod(12) }
      else setArchivePeriod(archivePeriod - 1)
    }
  }

  function nextPeriod() {
    if (archiveType === 'weekly') {
      const monday = getMondayOfISOWeek(archiveYear, archivePeriod)
      monday.setDate(monday.getDate() + 7)
      const nextMonday = getCurrentMonday()
      if (monday > nextMonday) return
      setArchiveYear(monday.getFullYear())
      setArchivePeriod(getWeekNumber(monday))
    } else {
      const now = new Date()
      if (archiveYear === now.getFullYear() && archivePeriod >= now.getMonth() + 1) return
      if (archivePeriod === 12) { setArchiveYear(archiveYear + 1); setArchivePeriod(1) }
      else setArchivePeriod(archivePeriod + 1)
    }
  }

  const sorted = [...users].sort((a, b) => {
    if (!a.hasGoal && b.hasGoal) return 1
    if (a.hasGoal && !b.hasGoal) return -1
    if (sort === 'weekly') return b.weeklyProgress - a.weeklyProgress || b.overallProgress - a.overallProgress
    if (sort === 'monthly') return b.monthlyProgress - a.monthlyProgress || b.overallProgress - a.overallProgress
    return b.overallProgress - a.overallProgress
  })

  const topUsers = sorted.slice(0, 3)

  const pointsSorted = [...users].sort((a, b) => b.totalPoints - a.totalPoints)

  function battleColor(p: number, hit: boolean) {
    if (hit) return '#10b981'
    if (p >= 75) return '#3b82f6'
    if (p >= 50) return '#f59e0b'
    if (p >= 25) return '#6b7280'
    return '#4b5563'
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-white">Community Battles</h1>
        <p className="text-slate-400 text-sm mt-0.5">
          Nur Prozent-Fortschritte sichtbar – kein echtes Gewicht wird geteilt.
        </p>
      </div>

      {/* Privacy Banner */}
      <div className="flex items-start gap-3 bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
        <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
          <Swords className="w-4 h-4 text-blue-400" />
        </div>
        <div>
          <p className="text-blue-300 text-sm font-medium">Battle-Modus aktiv</p>
          <p className="text-slate-400 text-xs mt-0.5">
            Die Community sieht deinen Woche/Monat-Fortschritt als %-Wert. Dein Gewicht bleibt privat.
            Als Startwert der Woche gilt der letzte Eintrag bis Montag (bis zu 8 Tage zurück). Egal wann du in der Woche einträgst – was zählt ist, ob du dein Ziel erreichst.
          </p>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1">
        {([
          { key: 'battles', label: 'Battles' },
          { key: 'archive', label: 'Archiv' },
          { key: 'points', label: 'Punkte' },
        ] as { key: MainTab; label: string }[]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setMainTab(key)}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${
              mainTab === key ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── BATTLES TAB ─────────────────────────────────────────────────────── */}
      {mainTab === 'battles' && (
        <>
          {/* Sort Tabs */}
          <div className="flex gap-1 bg-slate-800/50 border border-slate-700/50 rounded-xl p-1">
            {([
              { key: 'weekly', short: 'Woche', long: `Wochenbattle (${currentWeekLabel})` },
              { key: 'monthly', short: 'Monat', long: `Monatsbattle (${currentMonthLabel})` },
              { key: 'overall', short: 'Gesamt', long: 'Gesamtziel' },
            ] as { key: SortMode; short: string; long: string }[]).map(({ key, short, long }) => (
              <button
                key={key}
                onClick={() => setSort(key)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all px-1 ${
                  sort === key ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="sm:hidden">{short}</span>
                <span className="hidden sm:inline truncate">{long}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="text-slate-400 text-sm py-8 text-center">Lade Community...</div>
          ) : users.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400">Noch keine öffentlichen Profile</p>
            </div>
          ) : (
            <>
              {/* Podium */}
              {topUsers.length > 0 && (
                <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <Trophy className="w-5 h-5 text-yellow-400" />
                    <h2 className="font-semibold text-white">
                      Top 3 – {sort === 'weekly' ? `Wochenbattle ${currentWeekLabel}` : sort === 'monthly' ? `Monatsbattle ${currentMonthLabel}` : 'Gesamtfortschritt'}
                    </h2>
                  </div>
                  <div className="grid md:grid-cols-3 gap-4">
                    {topUsers.map((user, i) => {
                      const mainProgress = sort === 'weekly' ? user.weeklyProgress : sort === 'monthly' ? user.monthlyProgress : user.overallProgress
                      const mainHit = sort === 'weekly' ? user.weeklyHit : sort === 'monthly' ? user.monthlyHit : user.overallProgress >= 100
                      return (
                        <div
                          key={user.id}
                          className={`bg-slate-700/50 rounded-xl p-4 text-center ${
                            i === 0 ? 'md:order-2 border border-yellow-500/20' : i === 1 ? 'md:order-1' : 'md:order-3'
                          }`}
                        >
                          <div className="text-2xl mb-2">{medalEmoji[i]}</div>
                          <div className="flex justify-center mb-3">
                            <ProgressRing
                              progress={mainProgress}
                              size={80}
                              strokeWidth={8}
                              color={battleColor(mainProgress, mainHit)}
                              label={`${mainProgress}%`}
                            />
                          </div>
                          <div className="flex justify-center mb-2">
                            <Avatar user={user} />
                          </div>
                          <p className="text-white font-semibold">{user.name}</p>
                          {user.totalPoints > 0 && (
                            <p className="text-xs text-yellow-400 mt-0.5">{user.totalPoints} Pkt. gesamt</p>
                          )}
                          {mainHit && (
                            <span className="inline-block mt-1.5 text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">
                              ✓ Ziel erreicht!
                            </span>
                          )}
                          {user.hasGoal && (
                            <div className="mt-2 flex justify-center gap-3 text-xs text-slate-500">
                              <span>{user.weeklyTarget.toFixed(1)} kg/Wo</span>
                              <span>{user.monthlyTarget.toFixed(1)} kg/Mo</span>
                            </div>
                          )}
                          {sort !== 'overall' && (
                            <div className="mt-3 space-y-1.5 text-left">
                              <BattleMiniBar label="Gesamt" value={user.overallProgress} color="#6b7280" />
                            </div>
                          )}
                          {sort === 'overall' && user.hasGoal && (
                            <div className="mt-3 space-y-1.5 text-left">
                              <BattleMiniBar label={`Wo ${currentWeekLabel}`} value={user.weeklyProgress} color={battleColor(user.weeklyProgress, user.weeklyHit)} />
                              <BattleMiniBar label={currentMonthLabel} value={user.monthlyProgress} color={battleColor(user.monthlyProgress, user.monthlyHit)} />
                            </div>
                          )}
                          <div className="flex justify-center gap-3 mt-2.5 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <Flame className="w-3 h-3 text-orange-400" />
                              {user.streak}
                            </span>
                            <span>{user.entryCount} Einträge</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Full List */}
              <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                <div className="hidden sm:grid px-5 py-3 border-b border-slate-700 grid-cols-12 gap-2 text-xs text-slate-400 font-medium">
                  <span className="col-span-1">#</span>
                  <span className="col-span-3">Name</span>
                  <span className="col-span-2 text-center">Gesamtziel</span>
                  <span className="col-span-2 text-center">Woche</span>
                  <span className="col-span-2 text-center">Monat</span>
                  <span className="col-span-1 text-center">🔥</span>
                  <span className="col-span-1 text-center">Pkt.</span>
                </div>
                <div className="sm:hidden px-3 py-3 border-b border-slate-700 flex text-xs text-slate-400 font-medium">
                  <span className="w-5">#</span>
                  <span className="w-7" />
                  <span className="flex-1">Name</span>
                  <span className="w-16 text-center">
                    {sort === 'weekly' ? 'Woche' : sort === 'monthly' ? 'Monat' : 'Gesamt'}
                  </span>
                  <span className="w-10 text-center">Pkt.</span>
                  <span className="w-6 text-center">🔥</span>
                </div>
                <div className="divide-y divide-slate-700">
                  {sorted.map((user, i) => (
                    <UserRow
                      key={user.id}
                      user={user}
                      rank={i + 1}
                      sortMode={sort}
                      weekLabel={currentWeekLabel}
                      monthLabel={currentMonthLabel}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ── ARCHIVE TAB ─────────────────────────────────────────────────────── */}
      {mainTab === 'archive' && (
        <div className="space-y-4">
          {/* Archive type switch */}
          <div className="flex gap-1 bg-slate-800/50 border border-slate-700/50 rounded-xl p-1">
            <button
              onClick={() => {
                setArchiveType('weekly')
                setArchivePeriod(getWeekNumber(getCurrentMonday()))
                setArchiveYear(getCurrentMonday().getFullYear())
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                archiveType === 'weekly' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Wochenbattles
            </button>
            <button
              onClick={() => {
                setArchiveType('monthly')
                setArchivePeriod(new Date().getMonth() + 1)
                setArchiveYear(new Date().getFullYear())
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                archiveType === 'monthly' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Monatsbattles
            </button>
          </div>

          {/* Period Navigator */}
          <div className="flex items-center justify-between bg-slate-800 border border-slate-700 rounded-xl px-4 py-3">
            <button
              onClick={prevPeriod}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="text-center">
              <p className="text-white font-semibold">
                {archiveType === 'weekly'
                  ? `KW ${archivePeriod} · ${archiveYear}`
                  : new Date(archiveYear, archivePeriod - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
                }
              </p>
              <p className="text-slate-500 text-xs mt-0.5">
                {archiveType === 'weekly' ? 'Wochenbattle' : 'Monatsbattle'}
              </p>
            </div>
            <button
              onClick={nextPeriod}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Archive Results */}
          {archiveLoading ? (
            <div className="text-slate-400 text-sm py-8 text-center">Lade Archiv...</div>
          ) : archiveBattle && archiveBattle.entries.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>Keine Daten für diesen Zeitraum</p>
            </div>
          ) : archiveBattle ? (
            <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-700 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-400" />
                <h3 className="font-semibold text-white text-sm">{archiveBattle.label}</h3>
                <span className="ml-auto text-xs text-slate-500">{archiveBattle.entries.length} Teilnehmer</span>
              </div>
              <div className="divide-y divide-slate-700">
                {archiveBattle.entries.map((entry) => (
                  <ArchiveRow key={entry.userId} entry={entry} />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* ── POINTS TAB ──────────────────────────────────────────────────────── */}
      {mainTab === 'points' && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
            <Trophy className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-yellow-300 text-sm font-medium">Gesamtrangliste</p>
              <p className="text-slate-400 text-xs mt-0.5">
                Jeder, der das Wochenziel erreicht, bekommt 1 Punkt. Jeder, der das Monatsziel erreicht, bekommt 10 Punkte. Hier siehst du die kumulierten Punkte.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="text-slate-400 text-sm py-8 text-center">Lade Rangliste...</div>
          ) : (
            <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
              <div className="hidden sm:grid px-5 py-3 border-b border-slate-700 grid-cols-12 gap-2 text-xs text-slate-400 font-medium">
                <span className="col-span-1">#</span>
                <span className="col-span-5">Name</span>
                <span className="col-span-3 text-center">Gesamtziel</span>
                <span className="col-span-3 text-right">Punkte gesamt</span>
              </div>
              <div className="divide-y divide-slate-700">
                {pointsSorted.map((user, i) => (
                  <div key={user.id} className="px-5 py-3 flex items-center gap-3 sm:grid sm:grid-cols-12 sm:gap-2">
                    <div className="sm:col-span-1 flex items-center justify-center w-6">
                      {rankIcon(i + 1)}
                    </div>
                    <div className="sm:col-span-5 flex items-center gap-2 flex-1 min-w-0">
                      <Avatar user={user} />
                      <span className="text-white text-xs font-medium truncate">{user.name}</span>
                    </div>
                    <div className="sm:col-span-3 hidden sm:flex flex-col items-center gap-1">
                      {user.hasGoal ? (
                        <>
                          <div className="w-full bg-slate-700 rounded-full h-1.5">
                            <div className="h-1.5 rounded-full" style={{ width: `${user.overallProgress}%`, backgroundColor: '#6b7280' }} />
                          </div>
                          <span className="text-slate-400 text-xs">{user.overallProgress}%</span>
                        </>
                      ) : <span className="text-slate-600 text-xs">—</span>}
                    </div>
                    <div className="sm:col-span-3 ml-auto sm:ml-0 text-right">
                      {user.totalPoints > 0 ? (
                        <span className="text-yellow-400 font-bold text-sm">{user.totalPoints}</span>
                      ) : (
                        <span className="text-slate-600 text-xs">0</span>
                      )}
                      <span className="text-slate-500 text-xs ml-1">Pkt.</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Archive Row ───────────────────────────────────────────────────────────────

function ArchiveRow({ entry }: { entry: HistoryEntry }) {
  const color = entry.progress >= 100 ? '#10b981' : entry.progress >= 75 ? '#3b82f6' : entry.progress >= 50 ? '#f59e0b' : '#6b7280'
  const achievedStr = entry.achieved >= 0
    ? `-${entry.achieved.toFixed(1)} kg`
    : `+${Math.abs(entry.achieved).toFixed(1)} kg`

  return (
    <div className="px-5 py-3 flex items-center gap-3">
      <div className="w-8 flex items-center justify-center flex-shrink-0">
        {entry.rank === 1 ? <span className="text-xl">🥇</span>
          : entry.rank === 2 ? <span className="text-xl">🥈</span>
          : entry.rank === 3 ? <span className="text-xl">🥉</span>
          : entry.rank <= 10 ? <Star className="w-4 h-4 text-yellow-400" />
          : <span className="text-slate-500 text-sm">{entry.rank}.</span>}
      </div>
      <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300 flex-shrink-0">
        {entry.name.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm font-medium truncate">{entry.name}</p>
        {entry.achieved !== 0 && (
          <p className={`text-xs ${entry.achieved > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {achievedStr}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center gap-2">
          <div className="w-20 bg-slate-700 rounded-full h-1.5">
            <div className="h-1.5 rounded-full" style={{ width: `${entry.progress}%`, backgroundColor: color }} />
          </div>
          <span className="text-xs font-medium text-white w-10 text-right">
            {entry.progress}%{entry.progress >= 100 ? ' ✓' : ''}
          </span>
        </div>
        {entry.points > 0 && (
          <span className="text-yellow-400 text-xs font-semibold">+{entry.points} Pkt.</span>
        )}
      </div>
    </div>
  )
}

// ── User Row ──────────────────────────────────────────────────────────────────

function UserRow({
  user, rank, sortMode, weekLabel, monthLabel,
}: {
  user: CommunityUser
  rank: number
  sortMode: SortMode
  weekLabel: string
  monthLabel: string
}) {
  const [expanded, setExpanded] = useState(false)
  const highlightWeekly = sortMode === 'weekly'
  const highlightMonthly = sortMode === 'monthly'

  function battleColor(p: number, hit: boolean) {
    if (hit) return '#10b981'
    if (p >= 75) return '#3b82f6'
    if (p >= 50) return '#f59e0b'
    if (p >= 25) return '#6b7280'
    return '#4b5563'
  }

  return (
    <>
      <button
        onClick={() => user.hasGoal && setExpanded(!expanded)}
        className={`w-full transition-colors ${user.hasGoal ? 'hover:bg-slate-700/40 cursor-pointer' : ''}`}
      >
        {/* Mobile */}
        <div className="sm:hidden px-3 py-3 flex items-center gap-2">
          <span className="text-slate-500 text-xs w-5 flex-shrink-0">{rank}.</span>
          <Avatar user={user} size="sm" />
          <div className="flex-1 min-w-0 text-left">
            <p className="text-white font-medium text-xs truncate">{user.name}</p>
            {user.goalTitle && <p className="text-slate-500 text-xs truncate">{user.goalTitle}</p>}
          </div>
          <div className="w-16 flex-shrink-0">
            {user.hasGoal ? (
              sortMode === 'overall' ? (
                <div className="flex flex-col items-center gap-0.5">
                  <div className="w-full bg-slate-700 rounded-full h-1.5">
                    <div className="h-1.5 rounded-full" style={{ width: `${user.overallProgress}%`, backgroundColor: '#6b7280' }} />
                  </div>
                  <span className="text-xs font-medium text-slate-300">{user.overallProgress}%</span>
                </div>
              ) : sortMode === 'weekly' ? (
                <BattleCell value={user.weeklyProgress} hit={user.weeklyHit} highlight achieved={user.weeklyAchieved} target={user.weeklyTarget} compact />
              ) : (
                <BattleCell value={user.monthlyProgress} hit={user.monthlyHit} highlight achieved={user.monthlyAchieved} target={user.monthlyTarget} compact />
              )
            ) : <span className="text-slate-600 text-xs block text-center">—</span>}
          </div>
          <div className="w-10 flex-shrink-0 text-right">
            {user.totalPoints > 0
              ? <span className="text-yellow-400 text-xs font-semibold">{user.totalPoints}</span>
              : <span className="text-slate-600 text-xs">—</span>}
          </div>
          <div className="w-6 flex-shrink-0 text-center">
            {user.streak > 0
              ? <span className="text-orange-400 text-xs font-medium">{user.streak}</span>
              : <span className="text-slate-600 text-xs">—</span>}
          </div>
        </div>

        {/* Desktop */}
        <div className="hidden sm:grid px-5 py-3 grid-cols-12 gap-2 items-center text-sm">
          <span className="col-span-1 text-slate-500 text-xs">{rank}.</span>
          <div className="col-span-3 flex items-center gap-2 min-w-0">
            <Avatar user={user} />
            <div className="min-w-0">
              <p className="text-white font-medium text-xs truncate">{user.name}</p>
            </div>
          </div>
          <div className="col-span-2">
            {user.hasGoal ? (
              <div className="flex flex-col items-center gap-1">
                <div className="w-full bg-slate-700 rounded-full h-1.5">
                  <div className="h-1.5 rounded-full" style={{ width: `${user.overallProgress}%`, backgroundColor: '#6b7280' }} />
                </div>
                <span className="text-slate-300 text-xs">{user.overallProgress}%</span>
              </div>
            ) : <span className="text-slate-600 text-xs block text-center">—</span>}
          </div>
          <div className="col-span-2">
            {user.hasGoal
              ? <BattleCell value={user.weeklyProgress} hit={user.weeklyHit} highlight={highlightWeekly} achieved={user.weeklyAchieved} target={user.weeklyTarget} />
              : <span className="text-slate-600 text-xs block text-center">—</span>}
          </div>
          <div className="col-span-2">
            {user.hasGoal
              ? <BattleCell value={user.monthlyProgress} hit={user.monthlyHit} highlight={highlightMonthly} achieved={user.monthlyAchieved} target={user.monthlyTarget} />
              : <span className="text-slate-600 text-xs block text-center">—</span>}
          </div>
          <div className="col-span-1 text-center">
            {user.streak > 0
              ? <span className="text-orange-400 text-xs font-medium">{user.streak}</span>
              : <span className="text-slate-600 text-xs">—</span>}
          </div>
          <div className="col-span-1 text-right">
            {user.totalPoints > 0
              ? <span className="text-yellow-400 text-xs font-semibold">{user.totalPoints}</span>
              : <span className="text-slate-600 text-xs">0</span>}
          </div>
        </div>
      </button>

      {expanded && user.hasGoal && (
        <div className="px-5 pb-4 bg-slate-700/20">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <DetailCard
              label="Gesamtziel"
              sublabel={user.targetDate ? `Bis ${formatDate(user.targetDate)}` : undefined}
              progress={user.overallProgress}
              color="#6b7280"
            />
            <DetailCard
              label={`Wochenbattle (${weekLabel})`}
              sublabel={user.weeklyHit ? '✓ Wochenziel erreicht!' : undefined}
              progress={user.weeklyProgress}
              color={user.weeklyHit ? '#10b981' : '#3b82f6'}
              achieved={user.weeklyAchieved}
              target={user.weeklyTarget}
            />
            <DetailCard
              label={`Monatsbattle (${monthLabel})`}
              sublabel={user.monthlyHit ? '✓ Monatsziel erreicht!' : undefined}
              progress={user.monthlyProgress}
              color={user.monthlyHit ? '#10b981' : '#8b5cf6'}
              achieved={user.monthlyAchieved}
              target={user.monthlyTarget}
            />
          </div>
        </div>
      )}
    </>
  )
}

// ── Small Components ──────────────────────────────────────────────────────────

function BattleCell({
  value, hit, highlight, achieved, target, compact = false,
}: {
  value: number; hit: boolean; highlight: boolean
  achieved: number | null; target: number; compact?: boolean
}) {
  const color = hit ? '#10b981' : value >= 50 ? '#3b82f6' : '#6b7280'
  const achievedStr = achieved !== null
    ? achieved >= 0 ? `-${achieved.toFixed(1)} kg` : `+${Math.abs(achieved).toFixed(1)} kg`
    : null
  return (
    <div className={`flex flex-col items-center gap-0.5 ${highlight ? 'opacity-100' : 'opacity-60'}`}>
      <div className="w-full bg-slate-700 rounded-full h-1.5">
        <div className="h-1.5 rounded-full transition-all" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
      <span className={`text-xs font-medium ${hit ? 'text-emerald-400' : 'text-slate-300'}`}>
        {value}%{hit ? ' ✓' : ''}
      </span>
      {!compact && (
        <>
          {achievedStr !== null ? (
            <span className={`text-xs ${achieved !== null && achieved < 0 ? 'text-red-400' : 'text-slate-400'}`}>
              {achievedStr}
            </span>
          ) : (
            <span className="text-xs text-slate-600">—</span>
          )}
          <span className="text-xs text-slate-600">Ziel: {target.toFixed(1)} kg</span>
        </>
      )}
    </div>
  )
}

function BattleMiniBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-400 mb-0.5">
        <span>{label}</span>
        <span className="text-white">{value}%</span>
      </div>
      <div className="h-1 bg-slate-600 rounded-full">
        <div className="h-1 rounded-full" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

function DetailCard({ label, sublabel, progress, color, achieved, target }: {
  label: string; sublabel?: string; progress: number; color: string
  achieved?: number | null; target?: number
}) {
  return (
    <div className="bg-slate-800 rounded-xl p-3 text-center">
      <div className="flex justify-center mb-2">
        <ProgressRing progress={progress} size={64} strokeWidth={6} color={color} label={`${progress}%`} />
      </div>
      <p className="text-slate-300 text-xs font-medium">{label}</p>
      {sublabel && <p className="text-emerald-400 text-xs mt-0.5">{sublabel}</p>}
      {target !== undefined && (
        <p className="text-slate-500 text-xs mt-1">Ziel: {target.toFixed(1)} kg</p>
      )}
      {achieved !== undefined && achieved !== null && (
        <p className={`text-xs mt-0.5 font-medium ${achieved < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
          {achieved >= 0 ? `-${achieved.toFixed(1)} kg` : `+${Math.abs(achieved).toFixed(1)} kg`}
        </p>
      )}
    </div>
  )
}

function getMondayOfISOWeek(year: number, week: number): Date {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const dayOfWeek = jan4.getUTCDay() || 7
  const monday = new Date(jan4)
  monday.setUTCDate(jan4.getUTCDate() - (dayOfWeek - 1) + (week - 1) * 7)
  return new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate(), 0, 0, 0, 0)
}
