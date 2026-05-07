'use client'
import { useState, useEffect, useCallback } from 'react'
import { Scale, Plus, Trash2, CalendarDays, StickyNote, TrendingDown, TrendingUp, Pencil, X, Info, AlertTriangle } from 'lucide-react'
import { WeightChart } from '@/components/charts/WeightChart'
import { formatDate, formatWeight } from '@/lib/utils'

function getCurrentMonday(): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return d.toISOString().split('T')[0]
}

function isMonday(dateStr: string): boolean {
  const [y, m, day] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, day).getDay() === 1
}

interface WeightEntry {
  id: string
  weight: number
  date: string
  note: string | null
}

export default function WeightPage() {
  const [entries, setEntries] = useState<WeightEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ weight: '', date: new Date().toLocaleDateString('en-CA'), note: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [editingEntry, setEditingEntry] = useState<WeightEntry | null>(null)
  const [editForm, setEditForm] = useState({ weight: '', date: '', note: '' })
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const load = useCallback(async () => {
    const res = await fetch('/api/weight?limit=90')
    if (res.ok) setEntries(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    const res = await fetch('/api/weight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        weight: parseFloat(form.weight),
        date: form.date,
        note: form.note || undefined,
      }),
    })
    setSaving(false)
    if (res.ok) {
      setShowForm(false)
      setForm({ weight: '', date: getCurrentMonday(), note: '' })
      load()
    } else {
      const d = await res.json()
      setError(d.error ?? 'Fehler beim Speichern')
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Eintrag wirklich löschen?')) return
    await fetch(`/api/weight?id=${id}`, { method: 'DELETE' })
    load()
  }

  function openEdit(entry: WeightEntry) {
    setEditingEntry(entry)
    setEditForm({
      weight: String(entry.weight),
      date: new Date(entry.date).toISOString().split('T')[0],
      note: entry.note ?? '',
    })
    setEditError('')
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingEntry) return
    setEditError('')
    setEditSaving(true)
    const res = await fetch('/api/weight', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingEntry.id,
        weight: parseFloat(editForm.weight),
        date: editForm.date,
        note: editForm.note || null,
      }),
    })
    setEditSaving(false)
    if (res.ok) {
      setEditingEntry(null)
      load()
    } else {
      const d = await res.json()
      setEditError(d.error ?? 'Fehler beim Speichern')
    }
  }

  const sorted = [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  const chartEntries = [...entries].map((e) => ({ date: e.date, weight: e.weight }))

  // Weekly averages
  const weeklyMap: Record<string, number[]> = {}
  entries.forEach((e) => {
    const d = new Date(e.date)
    const monday = new Date(d)
    monday.setDate(d.getDate() - d.getDay() + 1)
    const key = monday.toISOString().split('T')[0]
    if (!weeklyMap[key]) weeklyMap[key] = []
    weeklyMap[key].push(e.weight)
  })
  const weeklyAvgs = Object.entries(weeklyMap)
    .map(([week, weights]) => ({
      week,
      avg: Math.round((weights.reduce((a, b) => a + b, 0) / weights.length) * 10) / 10,
      count: weights.length,
    }))
    .sort((a, b) => b.week.localeCompare(a.week))
    .slice(0, 8)

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Edit Modal */}
      {editingEntry && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-white">Eintrag bearbeiten</h2>
              <button onClick={() => setEditingEntry(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            {editError && <p className="text-red-400 text-sm mb-4">{editError}</p>}
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Gewicht (kg) *</label>
                <div className="relative">
                  <Scale className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="number" step="0.1" min="20" max="500" required
                    value={editForm.weight}
                    onChange={(e) => setEditForm({ ...editForm, weight: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Datum</label>
                <div className="relative">
                  <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="date" value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1.5">Notiz</label>
                <div className="relative">
                  <StickyNote className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="text" maxLength={200} value={editForm.note}
                    onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                    placeholder="Optional..."
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="submit" disabled={editSaving}
                  className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg font-medium transition-colors">
                  {editSaving ? 'Speichern...' : 'Speichern'}
                </button>
                <button type="button" onClick={() => setEditingEntry(null)}
                  className="px-6 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors">
                  Abbrechen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Gewichts-Log</h1>
          <p className="text-slate-400 text-sm mt-0.5">{entries.length} Einträge gesamt</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Eintragen
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 animate-slide-up">
          <h2 className="font-semibold text-white mb-4">Neuer Eintrag</h2>
          {error && <p className="text-red-400 text-sm mb-4">{error}</p>}
          <form onSubmit={handleSubmit} className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-slate-300 mb-1.5">Gewicht (kg) *</label>
              <div className="relative">
                <Scale className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="number"
                  step="0.1"
                  min="20"
                  max="500"
                  required
                  value={form.weight}
                  onChange={(e) => setForm({ ...form, weight: e.target.value })}
                  placeholder="75.5"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1.5">Datum</label>
              <div className="relative">
                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1.5">Notiz</label>
              <div className="relative">
                <StickyNote className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Optional..."
                  maxLength={200}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="md:col-span-3 flex gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
              >
                {saving ? 'Speichern...' : 'Speichern'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-medium transition-colors"
              >
                Abbrechen
              </button>
            </div>
            <div className={`md:col-span-3 flex items-start gap-2 text-xs rounded-lg px-3 py-2.5 ${isMonday(form.date) ? 'text-emerald-300 bg-emerald-500/10 border border-emerald-500/20' : 'text-slate-400 bg-slate-700/40'}`}>
              <Info className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${isMonday(form.date) ? 'text-emerald-400' : 'text-slate-500'}`} />
              {isMonday(form.date)
                ? <span>Montag – ideal! Das Datum ist voreingestellt, du kannst aber jeden Tag eintragen. <a href="/faq" className="text-emerald-400 hover:underline">Mehr erfahren →</a></span>
                : <span>Du kannst jeden Tag wiegen – das zählt für deinen live Fortschritt. Einmal pro Woche reicht für die Battle-Wertung. <a href="/faq" className="text-slate-300 hover:underline">Mehr erfahren →</a></span>
              }
            </div>
          </form>
        </div>
      )}

      {/* Chart */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <h2 className="font-semibold text-white mb-4">Verlauf (letzte 30 Einträge)</h2>
        {loading ? (
          <div className="h-48 flex items-center justify-center text-slate-500">Lade...</div>
        ) : (
          <WeightChart entries={chartEntries.slice(0, 30)} />
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Weekly Averages */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <h2 className="font-semibold text-white mb-4">Wochendurchschnitte</h2>
          {weeklyAvgs.length === 0 ? (
            <p className="text-slate-500 text-sm">Noch keine Daten</p>
          ) : (
            <div className="space-y-2">
              {weeklyAvgs.map((w, i) => {
                const prev = weeklyAvgs[i + 1]
                const diff = prev ? Math.round((w.avg - prev.avg) * 10) / 10 : null
                return (
                  <div key={w.week} className="flex items-center justify-between py-2 border-b border-slate-700 last:border-0">
                    <div>
                      <p className="text-white text-sm font-medium">KW ab {formatDate(w.week)}</p>
                      <p className="text-slate-400 text-xs">{w.count} Einträge</p>
                    </div>
                    <div className="text-right">
                      <p className="text-white font-semibold">{formatWeight(w.avg)}</p>
                      {diff !== null && (
                        <p className={`text-xs flex items-center gap-0.5 justify-end ${diff < 0 ? 'text-emerald-400' : diff > 0 ? 'text-red-400' : 'text-slate-400'}`}>
                          {diff < 0 ? <TrendingDown className="w-3 h-3" /> : diff > 0 ? <TrendingUp className="w-3 h-3" /> : null}
                          {diff !== 0 ? `${diff > 0 ? '+' : ''}${diff} kg` : '±0'}
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Entries List */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <h2 className="font-semibold text-white mb-4">Letzte Einträge</h2>
          {loading ? (
            <div className="text-slate-500 text-sm">Lade...</div>
          ) : sorted.length === 0 ? (
            <p className="text-slate-500 text-sm">Noch keine Einträge</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {sorted.slice(0, 20).map((entry, i) => {
                const prev = sorted[i + 1]
                const diff = prev ? Math.round((entry.weight - prev.weight) * 10) / 10 : null
                return (
                  <div key={entry.id} className="flex items-center justify-between py-2 border-b border-slate-700 last:border-0 group">
                    <div>
                      <p className="text-white font-semibold">{formatWeight(entry.weight)}</p>
                      <p className="text-slate-400 text-xs">{formatDate(entry.date)}</p>
                      {entry.note && <p className="text-slate-500 text-xs italic">{entry.note}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {diff !== null && (
                        <span className={`text-xs ${diff < 0 ? 'text-emerald-400' : diff > 0 ? 'text-red-400' : 'text-slate-400'}`}>
                          {diff > 0 ? '+' : ''}{diff} kg
                        </span>
                      )}
                      <button
                        onClick={() => openEdit(entry)}
                        className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-white transition-all"
                        title="Bearbeiten"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(entry.id)}
                        className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-all"
                        title="Löschen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
