'use client'
import { useState, useEffect, useRef } from 'react'
import { User, Mail, Ruler, Lock, Globe, EyeOff, CheckCircle, AlertCircle, Flame, Camera, Trash2 } from 'lucide-react'
import { calcBMI, bmiCategory, formatDate } from '@/lib/utils'

interface Profile {
  id: string
  email: string
  name: string
  height: number | null
  bio: string | null
  isPublic: boolean
  streak: number
  createdAt: string
  role: string
  avatar: string | null
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [currentWeight, setCurrentWeight] = useState<number | null>(null)
  const [form, setForm] = useState({ name: '', height: '', bio: '', isPublic: true, currentPassword: '', newPassword: '' })
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/profile').then((r) => r.json()),
      fetch('/api/weight').then((r) => r.json()),
    ]).then(([profileData, weightData]) => {
      setProfile(profileData)
      setForm({
        name: profileData.name ?? '',
        height: profileData.height?.toString() ?? '',
        bio: profileData.bio ?? '',
        isPublic: profileData.isPublic ?? true,
        currentPassword: '',
        newPassword: '',
      })
      const entries = Array.isArray(weightData) ? weightData : (weightData.entries ?? [])
      if (entries.length > 0) setCurrentWeight(entries[0].weight)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess(false)
    setSaving(true)

    const body: Record<string, unknown> = {
      name: form.name,
      bio: form.bio,
      isPublic: form.isPublic,
    }
    if (form.height) body.height = parseFloat(form.height)
    if (form.newPassword && form.currentPassword) {
      body.newPassword = form.newPassword
      body.currentPassword = form.currentPassword
    }

    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    setSaving(false)
    if (res.ok) {
      setSuccess(true)
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '' }))
      const updated = await res.json()
      setProfile((p) => p ? { ...p, ...updated } : p)
      setTimeout(() => setSuccess(false), 3000)
    } else {
      const d = await res.json()
      setError(d.error ?? 'Fehler beim Speichern')
    }
  }

  function handleAvatarFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string

      // Resize client-side to max 256x256
      const img = new Image()
      img.onload = async () => {
        const canvas = document.createElement('canvas')
        const size = Math.min(img.width, img.height)
        canvas.width = 256
        canvas.height = 256
        const ctx = canvas.getContext('2d')!
        const sx = (img.width - size) / 2
        const sy = (img.height - size) / 2
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 256, 256)
        const resized = canvas.toDataURL('image/jpeg', 0.8)
        await uploadAvatar(resized)
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  async function uploadAvatar(dataUrl: string) {
    setAvatarUploading(true)
    const res = await fetch('/api/profile/avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatar: dataUrl }),
    })
    setAvatarUploading(false)
    if (res.ok) {
      setProfile((p) => p ? { ...p, avatar: dataUrl } : p)
    } else {
      const d = await res.json()
      setError(d.error ?? 'Fehler beim Hochladen')
    }
  }

  async function removeAvatar() {
    setAvatarUploading(true)
    await fetch('/api/profile/avatar', { method: 'DELETE' })
    setAvatarUploading(false)
    setProfile((p) => p ? { ...p, avatar: null } : p)
  }

  if (!profile) return <div className="text-slate-400 text-sm">Lade Profil...</div>

  const bmi = (profile.height && currentWeight) ? calcBMI(currentWeight, profile.height) : null
  const bmiInfo = bmi ? bmiCategory(bmi) : null

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Mein Profil</h1>
        <p className="text-slate-400 text-sm mt-0.5">Verwalte deine persönlichen Einstellungen</p>
      </div>

      {/* Avatar */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 flex items-center gap-5">
        <div className="relative flex-shrink-0">
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt={profile.name}
              className="w-20 h-20 rounded-full object-cover border-2 border-slate-600"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-slate-600 flex items-center justify-center text-2xl font-bold text-emerald-400">
              {profile.name.charAt(0).toUpperCase()}
            </div>
          )}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={avatarUploading}
            className="absolute -bottom-1 -right-1 w-7 h-7 bg-emerald-500 hover:bg-emerald-600 rounded-full flex items-center justify-center transition-colors disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5 text-white" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarFileChange}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-semibold truncate">{profile.name}</p>
          <p className="text-slate-400 text-sm truncate">{profile.email}</p>
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarUploading}
              className="text-xs text-emerald-400 hover:text-emerald-300 disabled:opacity-50 transition-colors"
            >
              {avatarUploading ? 'Wird hochgeladen...' : 'Bild ändern'}
            </button>
            {profile.avatar && !avatarUploading && (
              <>
                <span className="text-slate-600">·</span>
                <button
                  onClick={removeAvatar}
                  className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  Entfernen
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center">
          <Flame className="w-5 h-5 text-orange-400 mx-auto mb-2" />
          <p className="text-2xl font-bold text-white">{profile.streak}</p>
          <p className="text-slate-400 text-xs">Streak (Tage)</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center">
          <User className="w-5 h-5 text-blue-400 mx-auto mb-2" />
          <p className="text-sm font-bold text-white">{formatDate(profile.createdAt)}</p>
          <p className="text-slate-400 text-xs">Mitglied seit</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center">
          {profile.isPublic
            ? <Globe className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
            : <EyeOff className="w-5 h-5 text-slate-400 mx-auto mb-2" />
          }
          <p className="text-sm font-bold text-white">{profile.isPublic ? 'Öffentlich' : 'Privat'}</p>
          <p className="text-slate-400 text-xs">Profil-Sichtbarkeit</p>
        </div>
      </div>

      {/* BMI */}
      {bmi && bmiInfo && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-slate-400 text-sm">Aktueller BMI</p>
            <p className={`text-2xl font-bold mt-0.5 ${bmiInfo.color}`}>{bmi}</p>
          </div>
          <div className="text-right">
            <p className={`font-semibold ${bmiInfo.color}`}>{bmiInfo.label}</p>
            <p className="text-slate-400 text-xs mt-0.5">Basierend auf aktuellem Gewicht</p>
          </div>
        </div>
      )}

      {/* Form */}
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6">
        <h2 className="font-semibold text-white mb-5">Profil bearbeiten</h2>

        {success && (
          <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg px-4 py-3 mb-4 text-sm">
            <CheckCircle className="w-4 h-4" />
            Erfolgreich gespeichert!
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 mb-4 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-300 mb-1.5">Name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                minLength={2}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-1.5">E-Mail</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="email"
                value={profile.email}
                disabled
                className="w-full pl-10 pr-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-1.5">Körpergröße (cm)</label>
            <div className="relative">
              <Ruler className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="number"
                min={100}
                max={250}
                value={form.height}
                onChange={(e) => setForm({ ...form, height: e.target.value })}
                placeholder="175"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-1.5">Bio</label>
            <textarea
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              maxLength={300}
              rows={2}
              placeholder="Erzähl etwas über dich..."
              className="w-full px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-3">Sichtbarkeit</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setForm({ ...form, isPublic: true })}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                  form.isPublic
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                    : 'bg-slate-700 border-slate-600 text-slate-400 hover:border-slate-500'
                }`}
              >
                <Globe className="w-4 h-4" />
                <div className="text-left">
                  <p className="font-medium text-sm">Öffentlich</p>
                  <p className="text-xs opacity-70">Community sieht % Fortschritt</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, isPublic: false })}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                  !form.isPublic
                    ? 'bg-slate-600 border-slate-400/40 text-slate-200'
                    : 'bg-slate-700 border-slate-600 text-slate-400 hover:border-slate-500'
                }`}
              >
                <EyeOff className="w-4 h-4" />
                <div className="text-left">
                  <p className="font-medium text-sm">Privat</p>
                  <p className="text-xs opacity-70">Nur für dich sichtbar</p>
                </div>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-700 pt-4">
            <p className="text-slate-300 text-sm font-medium mb-3 flex items-center gap-2">
              <Lock className="w-4 h-4" />
              Passwort ändern (optional)
            </p>
            <div className="grid md:grid-cols-2 gap-3">
              <input
                type="password"
                value={form.currentPassword}
                onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                placeholder="Aktuelles Passwort"
                className="px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <input
                type="password"
                value={form.newPassword}
                onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                placeholder="Neues Passwort (min. 6)"
                minLength={6}
                className="px-3 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg font-semibold transition-colors"
          >
            {saving ? 'Speichern...' : 'Änderungen speichern'}
          </button>
        </form>
      </div>
    </div>
  )
}
