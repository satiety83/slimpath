'use client'
import { useState, useEffect, useCallback } from 'react'
import {
  Target, Plus, CheckCircle, XCircle, Clock, Trophy,
  TrendingDown, Calendar, Swords, AlertCircle, ChevronDown, ChevronUp,
  Pencil, Trash2, RotateCcw, AlertTriangle, Info
} from 'lucide-react'
import { ProgressRing } from '@/components/charts/ProgressRing'
import {
  calcProgress, calcWeeklyBattle, calcMonthlyBattle, calcWeekPlan,
  formatWeight, formatDate, getMotivation, daysLeft,
  type WeightEntry, type BattleStats, type WeekPlan
} from '@/lib/utils'

interface Goal {
  id: string
  title: string
  description: string | null
  startWeight: number
  targetWeight: number
  currentWeight: number | null
  weeklyTarget: number
  startDate: string
  targetDate: string
  isActive: boolean
  deletedAt: string | null
  createdAt: string
}

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [trash, setTrash] = useState<Goal[]>([])
  const [entries, setEntries] = useState<WeightEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showTrash, setShowTrash] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    title: '',
    description: '',
    startWeight: '',
    targetWeight: '',
    weeklyTarget: '1.0',
  })
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    startWeight: '',
    targetWeight: '',
    weeklyTarget: '',
  })
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const load = useCallback(async () => {
    const [goalsRes, trashRes, entriesRes] = await Promise.all([
      fetch('/api/goals'),
      fetch('/api/goals?trash=true'),
      fetch('/api/weight?limit=180'),
    ])
    if (goalsRes.ok) setGoals(await goalsRes.json())
    if (trashRes.ok) setTrash(await trashRes.json())
    if (entriesRes.ok) setEntries(await entriesRes.json())
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const previewTotalLoss = form.startWeight && form.targetWeight
    ? Math.abs(parseFloat(form.targetWeight) - parseFloat(form.startWeight))
    : null
  const previewWeeks = previewTotalLoss && form.weeklyTarget
    ? Math.ceil(previewTotalLoss / parseFloat(form.weeklyTarget))
    : null
  const previewMonthlyLoss = form.weeklyTarget
    ? Math.round(parseFloat(form.weeklyTarget) * 4.33 * 10) / 10
    : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: form.title,
        description: form.description || undefined,
        startWeight: parseFloat(form.startWeight),
        targetWeight: parseFloat(form.targetWeight),
        weeklyTarget: parseFloat(form.weeklyTarget),
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowForm(false)
      setForm({ title: '', description: '', startWeight: '', targetWeight: '', weeklyTarget: '1.0' })
      load()
    } else {
      const d = await res.json()
      setError(d.error ?? 'Fehler beim Speichern')
    }
  }

  function openEdit(goal: Goal) {
    setEditingGoal(goal)
    setEditForm({
      title: goal.title,
      description: goal.description ?? '',
      startWeight: String(goal.startWeight),
      targetWeight: String(goal.targetWeight),
      weeklyTarget: String(goal.weeklyTarget),
    })
    setEditError('')
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingGoal) return
    setEditError('')
    setEditSaving(true)
    const res = await fetch('/api/goals', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingGoal.id,
        title: editForm.title,
        description: editForm.description || null,
        startWeight: parseFloat(editForm.startWeight),
        targetWeight: parseFloat(editForm.targetWeight),
        weeklyTarget: parseFloat(editForm.weeklyTarget),
      }),
    })
    setEditSaving(false)
    if (res.ok) {
      setEditingGoal(null)
      load()
    } else {
      const d = await res.json()
      setEditError(d.error ?? 'Fehler beim Speichern')
    }
  }

  async function handleDelete(goal: Goal) {
    if (!confirm(`"${goal.title}" in den Papierkorb verschieben?`)) return
    await fetch(`/api/goals?id=${goal.id}`, { method: 'DELETE' })
    load()
  }

  async function handleRestore(goal: Goal) {
    const activeGoal = goals.find((g) => g.isActive)
    if (activeGoal && goal.isActive) {
      if (!confirm(`Du hast bereits ein aktives Ziel ("${activeGoal.title}"). Es wird beendet und durch "${goal.title}" ersetzt. Fortfahren?`)) return
    }
    await fetch('/api/goals', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: goal.id, restore: true }),
    })
    load()
  }

  async function handlePermanentDelete(goal: Goal) {
    if (!confirm(`"${goal.title}" endgültig löschen? Diese Aktion kann nicht rückgängig gemacht werden.`)) return
    await fetch(`/api/goals?id=${goal.id}&permanent=true`, { method: 'DELETE' })
    load()
  }

  const activeGoal = goals.find((g) => g.isActive)
  const pastGoals = goals.filter((g) => !g.isActive)

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Meine Ziele</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            Wochenbattle &amp; Monatsbattle – erreiche deine Teilziele
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">{activeGoal ? 'Ziel ersetzen' : 'Neues Ziel'}</span>
        </button>
      </div>

      {/* New Goal Form */}
      {showForm && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 animate-slide-up">
          <h2 className="font-semibold text-white mb-1">
            {activeGoal ? 'Aktives Ziel ersetzen' : 'Neues Ziel erstellen'}
          </h2>

          {/* Warning when replacing active goal */}
          {activeGoal && (
            <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg px-4 py-3 mb-4 mt-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-amber-300 text-sm">
                Dein aktuelles Ziel <strong>„{activeGoal.title}"</strong> wird beendet und als vergangenes Ziel gespeichert.
                Es ist jederzeit im Papierkorb wiederherstellbar.
              </p>
            </div>
          )}

          {!activeGoal && (
            <p className="text-slate-400 text-sm mb-5">
              Gib Startgewicht, Zielgewicht und deine wöchentliche Abnahme an.
              Zieldatum und Monatsziel werden automatisch berechnet.
            </p>
          )}

          {error && (
            <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 mb-4 text-sm">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Titel *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="z.B. Sommer-Ziel 2024"
                  className="w-full px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Beschreibung</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional..."
                  className="w-full px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Startgewicht *</label>
                <div className="relative">
                  <input
                    type="number" step="0.1" min="20" max="500" required
                    value={form.startWeight}
                    onChange={(e) => setForm({ ...form, startWeight: e.target.value })}
                    placeholder="90.0"
                    className="w-full px-3 py-2.5 pr-10 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">kg</span>
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Zielgewicht *</label>
                <div className="relative">
                  <input
                    type="number" step="0.1" min="20" max="500" required
                    value={form.targetWeight}
                    onChange={(e) => setForm({ ...form, targetWeight: e.target.value })}
                    placeholder="80.0"
                    className="w-full px-3 py-2.5 pr-10 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">kg</span>
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Wöchentliche Abnahme *</label>
                <div className="relative">
                  <input
                    type="number" step="0.1" min="0.1" max="10" required
                    value={form.weeklyTarget}
                    onChange={(e) => setForm({ ...form, weeklyTarget: e.target.value })}
                    placeholder="1.0"
                    className="w-full px-3 py-2.5 pr-16 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">kg/Wo</span>
                </div>
              </div>
            </div>

            {previewTotalLoss !== null && previewWeeks !== null && (
              <div className="bg-slate-700/60 border border-slate-600 rounded-xl p-4">
                <p className="text-slate-300 text-sm font-medium mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  Automatisch berechnet
                </p>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <PreviewBox label="Gesamtziel" value={`${previewTotalLoss.toFixed(1)} kg`} color="text-white" />
                  <PreviewBox label="Wochenziel" value={`${parseFloat(form.weeklyTarget).toFixed(1)} kg`} color="text-emerald-400" sublabel="Battle-Wert" />
                  <PreviewBox label="Monatsziel" value={`${previewMonthlyLoss} kg`} color="text-blue-400" sublabel="Battle-Wert" />
                  <PreviewBox label="Dauer" value={`${previewWeeks} Wochen`} color="text-purple-400" sublabel={`ca. ${Math.ceil(previewWeeks / 4.33)} Monate`} />
                </div>
                <div className="mt-3 flex items-start gap-2 bg-emerald-500/10 rounded-lg p-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <p className="text-emerald-300 text-xs">
                    Dein Zieldatum wird auf den{' '}
                    <strong>
                      {new Date(Date.now() + previewWeeks * 7 * 24 * 60 * 60 * 1000).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })}
                    </strong>{' '}
                    gesetzt.
                  </p>
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
              >
                {saving ? 'Speichern...' : activeGoal ? 'Ziel ersetzen' : 'Ziel erstellen'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors"
              >
                Abbrechen
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Modal */}
      {editingGoal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg animate-slide-up">
            <h2 className="font-semibold text-white mb-1">Ziel bearbeiten</h2>
            <p className="text-slate-400 text-sm mb-5">Änderungen werden gespeichert und das Zieldatum neu berechnet.</p>
            {editError && (
              <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 mb-4 text-sm">
                <AlertCircle className="w-4 h-4" />{editError}
              </div>
            )}
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Titel *</label>
                  <input type="text" required minLength={2} value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Beschreibung</label>
                  <input type="text" value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Startgewicht *</label>
                  <div className="relative">
                    <input type="number" step="0.1" min="20" max="500" required value={editForm.startWeight}
                      onChange={(e) => setEditForm({ ...editForm, startWeight: e.target.value })}
                      className="w-full px-3 py-2.5 pr-10 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">kg</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Zielgewicht *</label>
                  <div className="relative">
                    <input type="number" step="0.1" min="20" max="500" required value={editForm.targetWeight}
                      onChange={(e) => setEditForm({ ...editForm, targetWeight: e.target.value })}
                      className="w-full px-3 py-2.5 pr-10 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">kg</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-slate-300 mb-1.5">Wochenziel *</label>
                  <div className="relative">
                    <input type="number" step="0.1" min="0.1" max="10" required value={editForm.weeklyTarget}
                      onChange={(e) => setEditForm({ ...editForm, weeklyTarget: e.target.value })}
                      className="w-full px-3 py-2.5 pr-14 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">kg/Wo</span>
                  </div>
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={editSaving}
                  className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg font-medium transition-colors">
                  {editSaving ? 'Speichern...' : 'Speichern'}
                </button>
                <button type="button" onClick={() => setEditingGoal(null)}
                  className="px-6 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors">
                  Abbrechen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="text-slate-400 text-sm py-8 text-center">Lade Ziele...</div>
      ) : (
        <>
          {!activeGoal && !showForm && (
            <div className="bg-slate-800 border border-slate-700 rounded-2xl p-10 text-center">
              <Target className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 mb-4">Kein aktives Ziel. Erstelle jetzt dein erstes!</p>
              <button
                onClick={() => setShowForm(true)}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-medium transition-colors inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Ziel erstellen
              </button>
            </div>
          )}

          {activeGoal && (
            <ActiveGoalView goal={activeGoal} entries={entries}
              onEdit={() => openEdit(activeGoal)}
              onDelete={() => handleDelete(activeGoal)} />
          )}

          {pastGoals.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-300 mb-3">Vergangene Ziele</h2>
              <div className="space-y-2">
                {pastGoals.map((g) => (
                  <PastGoalRow key={g.id} goal={g}
                    onEdit={() => openEdit(g)}
                    onDelete={() => handleDelete(g)} />
                ))}
              </div>
            </div>
          )}

          {/* Trash / Papierkorb */}
          {trash.length > 0 && (
            <div>
              <button
                onClick={() => setShowTrash(!showTrash)}
                className="flex items-center gap-2 text-slate-400 hover:text-white text-sm transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Papierkorb ({trash.length})
                {showTrash ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showTrash && (
                <div className="mt-3 space-y-2">
                  {trash.map((g) => (
                    <TrashRow
                      key={g.id}
                      goal={g}
                      onRestore={() => handleRestore(g)}
                      onPermanentDelete={() => handlePermanentDelete(g)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Active Goal View ──────────────────────────────────────────────────────────

function ActiveGoalView({ goal, entries, onEdit, onDelete }: {
  goal: Goal; entries: WeightEntry[]
  onEdit: () => void; onDelete: () => void
}) {
  const [showAllWeeks, setShowAllWeeks] = useState(false)

  const currentWeight = entries[0]?.weight ?? goal.currentWeight ?? goal.startWeight
  const progress = calcProgress(goal.startWeight, goal.targetWeight, currentWeight)
  const remaining = Math.max(0, Math.abs(currentWeight - goal.targetWeight))
  const days = daysLeft(new Date(goal.targetDate))

  const weekly = calcWeeklyBattle(entries, goal.weeklyTarget, goal.startDate, goal.startWeight)
  const monthly = calcMonthlyBattle(entries, goal.weeklyTarget, goal.startDate, goal.startWeight)

  const totalWeeks = Math.ceil(
    Math.abs(goal.startWeight - goal.targetWeight) / goal.weeklyTarget
  )
  const weekPlan = calcWeekPlan(
    goal.startWeight,
    goal.weeklyTarget,
    new Date(goal.startDate),
    entries,
    totalWeeks
  )

  const displayWeeks = showAllWeeks ? weekPlan : weekPlan.slice(0, 8)

  return (
    <div className="space-y-4">
      {/* Overall Goal Hero */}
      <div className="bg-slate-800 border border-emerald-500/20 rounded-2xl p-6">
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse-slow" />
              <span className="text-xs text-emerald-400 font-medium uppercase tracking-wide">Aktives Ziel</span>
            </div>
            <h2 className="text-xl font-bold text-white">{goal.title}</h2>
            {goal.description && <p className="text-slate-400 text-sm mt-0.5">{goal.description}</p>}
          </div>
          <div className="flex items-center gap-2">
            <p className="text-slate-400 text-sm hidden sm:block">{formatDate(goal.startDate)} → {formatDate(goal.targetDate)}</p>
            <button onClick={onEdit} className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors" title="Bearbeiten">
              <Pencil className="w-4 h-4" />
            </button>
            <button onClick={onDelete} className="p-2 text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors" title="In Papierkorb">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-4 items-center">
          <div className="flex justify-center">
            <ProgressRing progress={progress} size={110} label={`${progress}%`} sublabel="Gesamtziel" />
          </div>
          <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-3">
            <InfoBox label="Startgewicht" value={formatWeight(goal.startWeight)} />
            <InfoBox label="Aktuell" value={formatWeight(currentWeight)} />
            <InfoBox label="Zielgewicht" value={formatWeight(goal.targetWeight)} color="text-emerald-400" />
            <InfoBox label="Noch" value={`${remaining.toFixed(1)} kg`} />
            <InfoBox label="Wochenziel" value={`${goal.weeklyTarget.toFixed(1)} kg/Wo`} color="text-emerald-300" />
            <InfoBox label="Monatsziel" value={`${(goal.weeklyTarget * 4.33).toFixed(1)} kg/Mo`} color="text-blue-300" />
            <InfoBox label="Tage noch" value={`${days}`} />
            <InfoBox label="Wochen gesamt" value={`${totalWeeks}`} />
          </div>
        </div>
        <p className="text-slate-400 text-xs mt-4 italic">{getMotivation(progress)}</p>
      </div>

      {/* Battle Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        <BattleCard battle={weekly} type="weekly" />
        <BattleCard battle={monthly} type="monthly" />
      </div>

      {/* Week-by-Week Plan */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            Wochenplan ({totalWeeks} Wochen)
          </h3>
          {weekPlan.length > 8 && (
            <button
              onClick={() => setShowAllWeeks(!showAllWeeks)}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
            >
              {showAllWeeks ? 'Weniger' : `Alle ${totalWeeks} Wochen`}
              {showAllWeeks ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left text-slate-400 py-2 pr-4 font-medium">Woche</th>
                <th className="text-left text-slate-400 py-2 pr-4 font-medium">Datum</th>
                <th className="text-right text-slate-400 py-2 pr-4 font-medium">Zielgewicht</th>
                <th className="text-right text-slate-400 py-2 pr-4 font-medium">Tatsächlich</th>
                <th className="text-center text-slate-400 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {displayWeeks.map((week, i) => {
                const isCurrentWeek =
                  new Date() >= week.weekStart &&
                  new Date() <= new Date(week.weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)

                return (
                  <tr key={i} className={`border-b border-slate-700 last:border-0 ${isCurrentWeek ? 'bg-emerald-500/5' : ''}`}>
                    <td className="py-2.5 pr-4">
                      <span className={`font-medium ${isCurrentWeek ? 'text-emerald-400' : 'text-slate-300'}`}>
                        KW {week.weekNum}
                        {isCurrentWeek && (
                          <span className="ml-2 text-xs bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">jetzt</span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-400 text-xs">
                      {week.weekStart.toLocaleDateString('de-DE', { day: '2-digit', month: 'short' })}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-slate-300 font-medium">
                      {formatWeight(week.expectedWeight)}
                    </td>
                    <td className="py-2.5 pr-4 text-right">
                      {week.actualWeight !== null ? (
                        <span className="text-white font-medium">{formatWeight(week.actualWeight)}</span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="py-2.5 text-center">
                      {week.achieved === null ? (
                        isCurrentWeek ? (
                          <span className="text-emerald-400 text-xs">⏳ läuft</span>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )
                      ) : week.achieved ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-medium">
                          <CheckCircle className="w-3.5 h-3.5" /> Geschafft
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-400 text-xs font-medium">
                          <XCircle className="w-3.5 h-3.5" /> Verfehlt
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ── Battle Card ───────────────────────────────────────────────────────────────

function BattleCard({ battle, type }: { battle: BattleStats; type: 'weekly' | 'monthly' }) {
  const isWeekly = type === 'weekly'
  const color = isWeekly ? '#10b981' : '#3b82f6'
  const borderColor = isWeekly ? 'border-emerald-500/30' : 'border-blue-500/30'
  const bgColor = isWeekly ? 'bg-emerald-500/5' : 'bg-blue-500/5'
  const titleColor = isWeekly ? 'text-emerald-400' : 'text-blue-400'

  const notStarted = battle.startWeight === null

  return (
    <div className={`${bgColor} border ${borderColor} rounded-2xl p-5`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isWeekly ? 'bg-emerald-500/20' : 'bg-blue-500/20'}`}>
            <Swords className={`w-4 h-4 ${titleColor}`} />
          </div>
          <div>
            <p className={`text-xs font-medium uppercase tracking-wide ${titleColor}`}>
              {isWeekly ? 'Wochenbattle' : 'Monatsbattle'}
            </p>
            <p className="text-white font-semibold text-sm">{battle.label}</p>
          </div>
        </div>
        {!notStarted && (
          <div className={`px-2.5 py-1 rounded-full text-xs font-medium ${
            battle.hit ? 'bg-emerald-500/20 text-emerald-400'
            : battle.daysLeft === 0 ? 'bg-red-500/20 text-red-400'
            : 'bg-slate-700 text-slate-300'
          }`}>
            {battle.hit ? '✓ Geschafft!' : battle.daysLeft === 0 ? '✗ Verfehlt' : `${battle.daysLeft}T noch`}
          </div>
        )}
      </div>

      {notStarted ? (
        <div className="text-center py-4">
          <p className="text-slate-500 text-sm">Noch kein Gewichtseintrag für diesen Zeitraum</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4 text-center text-sm">
            <div>
              <p className="text-slate-400 text-xs">Start</p>
              <p className="text-white font-semibold">
                {battle.startWeight ? formatWeight(battle.startWeight) : '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-400 text-xs">Aktuell</p>
              <p className="text-white font-semibold">
                {battle.currentWeight ? formatWeight(battle.currentWeight) : '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-400 text-xs">Ziel</p>
              <p className={`font-semibold ${isWeekly ? 'text-emerald-400' : 'text-blue-400'}`}>
                -{formatWeight(battle.targetLoss)}
              </p>
            </div>
          </div>

          <div className="mb-3">
            <div className="flex justify-between text-xs text-slate-400 mb-1.5">
              <span>
                {battle.achieved >= 0
                  ? `Abgenommen: ${battle.achieved.toFixed(1)} kg`
                  : `Zugenommen: ${Math.abs(battle.achieved).toFixed(1)} kg`}
              </span>
              <span>{battle.progress}%</span>
            </div>
            <div className="h-2.5 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${battle.progress}%`,
                  backgroundColor: battle.progress >= 100 ? '#10b981' : battle.achieved < 0 ? '#ef4444' : color,
                }}
              />
            </div>
          </div>

          {!battle.hit && battle.daysLeft > 0 && (
            <div className="bg-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-300 flex items-center justify-between">
              <span>Noch zu verlieren:</span>
              <span className="font-semibold text-white">
                {Math.max(0, battle.targetLoss - battle.achieved).toFixed(1)} kg
              </span>
            </div>
          )}

          {isWeekly && !battle.hit && battle.daysLeft > 0 && (
            <div className="mt-2 flex items-start gap-2 text-xs text-slate-400">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-slate-500" />
              <span>Für genaue Wochenwerte bitte <strong className="text-slate-300">montags</strong> (Startwert) und <strong className="text-slate-300">sonntags</strong> (Ergebnis) wiegen. Zwischendurch kannst du jederzeit messen. <a href="/faq" className="text-emerald-400 hover:underline">Mehr zur Berechnung →</a></span>
            </div>
          )}

          {battle.hit && (
            <div className="bg-emerald-500/15 border border-emerald-500/20 rounded-lg px-3 py-2 text-xs text-emerald-400 flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5" />
              Ziel erreicht! Sogar {(battle.achieved - battle.targetLoss).toFixed(1)} kg mehr.
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Past Goal Row ─────────────────────────────────────────────────────────────

function PastGoalRow({ goal, onEdit, onDelete }: {
  goal: Goal; onEdit: () => void; onDelete: () => void
}) {
  const progress = goal.currentWeight
    ? calcProgress(goal.startWeight, goal.targetWeight, goal.currentWeight)
    : 0

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 opacity-70 flex items-center justify-between">
      <div>
        <p className="text-white font-medium">{goal.title}</p>
        <p className="text-slate-400 text-xs mt-0.5">
          {formatDate(goal.startDate)} – {formatDate(goal.targetDate)} ·{' '}
          {formatWeight(goal.startWeight)} → {formatWeight(goal.targetWeight)}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className={`font-bold ${progress >= 100 ? 'text-emerald-400' : 'text-slate-300'}`}>{progress}%</p>
          <p className="text-slate-500 text-xs">{goal.weeklyTarget.toFixed(1)} kg/Wo</p>
        </div>
        <button onClick={onEdit} className="p-1.5 text-slate-500 hover:text-white hover:bg-slate-700 rounded-lg transition-colors" title="Bearbeiten">
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button onClick={onDelete} className="p-1.5 text-slate-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors" title="In Papierkorb">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

// ── Trash Row ─────────────────────────────────────────────────────────────────

function TrashRow({ goal, onRestore, onPermanentDelete }: {
  goal: Goal; onRestore: () => void; onPermanentDelete: () => void
}) {
  const progress = goal.currentWeight
    ? calcProgress(goal.startWeight, goal.targetWeight, goal.currentWeight)
    : 0

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 flex items-center justify-between opacity-60 hover:opacity-80 transition-opacity">
      <div>
        <div className="flex items-center gap-2">
          <p className="text-slate-300 font-medium">{goal.title}</p>
          {goal.isActive && (
            <span className="text-xs bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">war aktiv</span>
          )}
        </div>
        <p className="text-slate-500 text-xs mt-0.5">
          {formatDate(goal.startDate)} – {formatDate(goal.targetDate)} ·{' '}
          {formatWeight(goal.startWeight)} → {formatWeight(goal.targetWeight)} · {progress}%
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onRestore}
          className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-colors"
          title="Wiederherstellen"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Wiederherstellen</span>
        </button>
        <button
          onClick={onPermanentDelete}
          className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
          title="Endgültig löschen"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

// ── Small Helpers ─────────────────────────────────────────────────────────────

function InfoBox({ label, value, color = 'text-white' }: { label: string; value: string; color?: string }) {
  return (
    <div className="bg-slate-700/50 rounded-lg p-2.5 text-center">
      <p className="text-slate-400 text-xs">{label}</p>
      <p className={`font-semibold text-sm mt-0.5 ${color}`}>{value}</p>
    </div>
  )
}

function PreviewBox({ label, value, color, sublabel }: { label: string; value: string; color: string; sublabel?: string }) {
  return (
    <div className="bg-slate-800/80 rounded-lg p-3">
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      <p className={`font-bold text-lg ${color}`}>{value}</p>
      {sublabel && <p className="text-slate-500 text-xs mt-0.5">{sublabel}</p>}
    </div>
  )
}
