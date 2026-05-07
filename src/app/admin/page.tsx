'use client'
import { useState, useEffect, useCallback } from 'react'
import { Users, BarChart3, Target, Activity, Trash2, Shield, RefreshCw, UserCog, KeyRound } from 'lucide-react'
import { formatDate } from '@/lib/utils'

interface Stats {
  totalUsers: number
  totalEntries: number
  totalGoals: number
  activeGoals: number
  activeThisMonth: number
  recentUsers: { id: string; name: string; email: string; createdAt: string; role: string }[]
}

interface AdminUser {
  id: string
  email: string
  name: string
  role: 'USER' | 'ADMIN'
  isPublic: boolean
  streak: number
  createdAt: string
  height: number | null
  _count: { entries: number; goals: number }
}

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'users'>('overview')
  const [saving, setSaving] = useState<string | null>(null)
  const [pwUser, setPwUser] = useState<string | null>(null)
  const [newPw, setNewPw] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const [statsRes, usersRes] = await Promise.all([
      fetch('/api/admin/stats'),
      fetch('/api/admin/users'),
    ])
    if (statsRes.ok) setStats(await statsRes.json())
    if (usersRes.ok) setUsers(await usersRes.json())
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleDelete(user: AdminUser) {
    if (!confirm(`"${user.name}" (${user.email}) wirklich löschen? Alle Daten gehen verloren!`)) return
    setSaving(user.id)
    const res = await fetch(`/api/admin/users?id=${user.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const d = await res.json()
      alert(d.error ?? 'Fehler beim Löschen')
    }
    setSaving(null)
    load()
  }

  async function handleRole(user: AdminUser) {
    const newRole = user.role === 'ADMIN' ? 'USER' : 'ADMIN'
    if (!confirm(`Rolle von "${user.name}" auf ${newRole} setzen?`)) return
    setSaving(user.id)
    await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: user.id, role: newRole }),
    })
    setSaving(null)
    load()
  }

  async function handlePwReset(user: AdminUser) {
    if (!newPw || newPw.length < 4) return
    setSaving(user.id)
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: user.id, newPassword: newPw }),
    })
    setSaving(null)
    if (res.ok) {
      setPwUser(null)
      setNewPw('')
      alert(`Passwort für "${user.name}" wurde geändert.`)
    } else {
      const d = await res.json()
      alert(d.error ?? 'Fehler')
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-purple-500/20 rounded-xl flex items-center justify-center">
            <Shield className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Admin-Panel</h1>
            <p className="text-slate-400 text-sm">Systemübersicht und Nutzerverwaltung</p>
          </div>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg text-sm transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Aktualisieren</span>
        </button>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1">
        {(['overview', 'users'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
              activeTab === tab ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab === 'overview' ? 'Übersicht' : `Benutzer (${users.length})`}
          </button>
        ))}
      </div>

      {loading && <div className="text-slate-400 text-sm text-center py-8">Lade Daten...</div>}

      {/* ── Overview ─────────────────────────────────────────────────────────── */}
      {!loading && activeTab === 'overview' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatBox icon={<Users className="w-5 h-5 text-blue-400" />} label="Benutzer gesamt" value={stats.totalUsers} />
            <StatBox icon={<BarChart3 className="w-5 h-5 text-emerald-400" />} label="Gewichtseinträge" value={stats.totalEntries} />
            <StatBox icon={<Target className="w-5 h-5 text-purple-400" />} label="Aktive Ziele" value={stats.activeGoals} />
            <StatBox icon={<Activity className="w-5 h-5 text-orange-400" />} label="Aktiv (30 Tage)" value={stats.activeThisMonth} />
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
            <h2 className="font-semibold text-white mb-4">Neueste Registrierungen</h2>
            <div className="space-y-2">
              {stats.recentUsers.map((user) => (
                <div key={user.id} className="flex items-center justify-between py-2 border-b border-slate-700 last:border-0">
                  <div>
                    <p className="text-white font-medium">{user.name}</p>
                    <p className="text-slate-400 text-xs">{user.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400 text-xs">{formatDate(user.createdAt)}</p>
                    {user.role === 'ADMIN' && (
                      <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full">Admin</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── User Management ───────────────────────────────────────────────────── */}
      {!loading && activeTab === 'users' && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
          <div className="divide-y divide-slate-700">
            {users.map((user) => (
              <div key={user.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  {/* Info */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-white text-sm">{user.name}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        user.role === 'ADMIN'
                          ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                          : 'bg-slate-700 text-slate-400'
                      }`}>
                        {user.role}
                      </span>
                    </div>
                    <p className="text-slate-400 text-xs mt-0.5">{user.email}</p>
                    <p className="text-slate-500 text-xs mt-1">
                      {user._count.entries} Einträge · {user._count.goals} Ziele · 🔥{user.streak} · {formatDate(user.createdAt)}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => handleRole(user)}
                      disabled={saving === user.id}
                      title={user.role === 'ADMIN' ? 'Zu USER degradieren' : 'Zu ADMIN befördern'}
                      className="p-2 text-slate-400 hover:text-purple-400 hover:bg-purple-500/10 rounded-lg transition-colors disabled:opacity-40"
                    >
                      <UserCog className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => { setPwUser(pwUser === user.id ? null : user.id); setNewPw('') }}
                      disabled={saving === user.id}
                      title="Passwort zurücksetzen"
                      className={`p-2 rounded-lg transition-colors disabled:opacity-40 ${
                        pwUser === user.id
                          ? 'text-amber-400 bg-amber-500/10'
                          : 'text-slate-400 hover:text-amber-400 hover:bg-amber-500/10'
                      }`}
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    {user.role !== 'ADMIN' && (
                      <button
                        onClick={() => handleDelete(user)}
                        disabled={saving === user.id}
                        title="Benutzer löschen"
                        className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Password reset form */}
                {pwUser === user.id && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Neues Passwort (min. 4 Zeichen)"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handlePwReset(user)}
                      className="flex-1 bg-slate-700 border border-slate-600 text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-amber-500"
                    />
                    <button
                      onClick={() => handlePwReset(user)}
                      disabled={newPw.length < 4 || saving === user.id}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-medium rounded-lg transition-colors"
                    >
                      Setzen
                    </button>
                    <button
                      onClick={() => { setPwUser(null); setNewPw('') }}
                      className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs rounded-lg transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function StatBox({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 bg-slate-700 rounded-lg flex items-center justify-center">{icon}</div>
      </div>
      <p className="text-3xl font-bold text-white">{value}</p>
      <p className="text-slate-400 text-xs mt-1">{label}</p>
    </div>
  )
}
