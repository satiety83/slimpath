'use client'

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="text-center">
        <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <svg
            className="w-10 h-10 text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
            <polyline points="16 17 22 17 22 11" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Kein Internet</h1>
        <p className="text-slate-400 mb-6">
          Du bist gerade offline. Sobald du wieder verbunden bist, lädt SlimPath weiter.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-medium transition-colors"
        >
          Erneut versuchen
        </button>
      </div>
    </div>
  )
}
