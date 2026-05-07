'use client'
import { useState } from 'react'
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react'

interface FaqItem {
  question: string
  answer: React.ReactNode
}

const faqs: FaqItem[] = [
  {
    question: 'Wie wird das Gesamtziel berechnet?',
    answer: (
      <div className="space-y-2">
        <p>Das Gesamtziel zeigt wie weit du zwischen deinem Startgewicht und Zielgewicht gekommen bist.</p>
        <div className="bg-slate-700/50 rounded-lg p-3 font-mono text-xs text-emerald-400">
          Fortschritt % = (Startgewicht − Aktuelles Gewicht) / (Startgewicht − Zielgewicht) × 100
        </div>
        <p className="text-slate-400 text-sm"><strong className="text-white">Beispiel:</strong> Start 100 kg, Ziel 80 kg, heute 90 kg → (100−90) / (100−80) × 100 = <strong className="text-white">50%</strong></p>
        <p className="text-slate-400 text-sm">Das Gesamtziel wird nie zurückgesetzt — es läuft bis du dein Ziel erreichst oder ein neues Ziel erstellst.</p>
      </div>
    ),
  },
  {
    question: 'Wie funktioniert die Wochenbattle?',
    answer: (
      <div className="space-y-2">
        <p>Die Wochenbattle läuft <strong className="text-white">Montag → Montag</strong>. Die App braucht für jede Woche zwei Werte: einen <strong className="text-white">Startwert (Baseline)</strong> und einen <strong className="text-white">Endwert</strong>.</p>
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm text-slate-300 space-y-1">
          <p className="font-medium text-white">Baseline:</p>
          <p>Der letzte Eintrag bis einschließlich Montag 23:59 Uhr — bis zu 8 Tage zurückgesucht.</p>
          <p className="font-medium text-white mt-2">Endwert:</p>
          <p>Der letzte Eintrag im Zeitraum Montag 00:00 bis zum nächsten Montag 23:59 Uhr.</p>
        </div>
        <div className="bg-slate-700/50 rounded-lg p-3 font-mono text-xs text-emerald-400">
          Fortschritt % = (Baseline − Endwert) / Wochenziel × 100
        </div>
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm text-slate-300 space-y-1">
          <p className="font-medium text-white">Beispiel KW 17 (Mo 20.04 – Mo 27.04):</p>
          <p>Fr 18.04: 100 kg (wird Baseline, liegt ≤ Mo 20.04 23:59 und max. 8 Tage zurück)</p>
          <p>Mi 23.04: 99,2 kg → live <span className="text-blue-400">80%</span></p>
          <p>Sa 26.04: 99,0 kg → live <span className="text-blue-400">100%</span></p>
          <p>Mo 27.04: 98,8 kg → KW 17 finalisiert mit <span className="text-emerald-400">100%</span> ✓</p>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-sm text-amber-300 flex gap-2">
          <span className="flex-shrink-0">⚠️</span>
          <div>
            <p className="font-medium">Wichtig: Ein einzelner Eintrag am Montag reicht allein nicht!</p>
            <p className="mt-1">Wer nur montags einträgt, setzt damit die Baseline. Als Endwert der <em>selben</em> Woche zählt dann erst ein weiterer Eintrag (Di–Mo der nächsten Woche). Ohne zweiten Eintrag ist der Fortschritt = 0.</p>
          </div>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-sm text-emerald-300 flex gap-2">
          <span className="flex-shrink-0">💡</span>
          <div>
            <p className="font-medium">Empfohlene Strategie:</p>
            <p className="mt-1">Einmal am Ende der Vorwoche (z.B. Freitag) oder am Montag als Baseline + einmal irgendwann Di–Mo der Folgewoche als Endwert. Oder: jeden Montag wiegen — dann gilt immer der vorherige Montag als Baseline und der aktuelle als Endwert.</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    question: 'Wie funktioniert die Monatsbattle?',
    answer: (
      <div className="space-y-2">
        <p>Die Monatsbattle misst wie viel du <strong className="text-white">in diesem Monat</strong> im Vergleich zu deinem Monatsziel abgenommen hast.</p>
        <div className="bg-slate-700/50 rounded-lg p-3 font-mono text-xs text-blue-400">
          Monatsziel = Wochenziel × 4,33{'\n'}
          Fortschritt % = (Monats-Baseline − Aktuelles Gewicht) / Monatsziel × 100
        </div>
        <p className="text-slate-400 text-sm"><strong className="text-white">Monats-Baseline:</strong> Der letzte Eintrag vor dem 1. des Monats (bis zu 40 Tage zurück). Hat das Ziel nach dem 1. gestartet, gilt das Startgewicht des Ziels.</p>
        <p className="text-slate-400 text-sm"><strong className="text-white">Beispiel:</strong> Wochenziel 0,5 kg → Monatsziel 2,2 kg. Letzter Eintrag vor dem 1. April war 88,5 kg, heute 85,8 kg → 2,7 / 2,2 × 100 = <strong className="text-white">100%</strong> ✓</p>
        <p className="text-slate-400 text-sm">Die App rechnet nur dann einen Monatsbattle-Wert, wenn im laufenden Monat mindestens ein Eintrag vorhanden ist.</p>
      </div>
    ),
  },
  {
    question: 'Wie funktioniert das Punkte-System?',
    answer: (
      <div className="space-y-2">
        <p>Punkte gibt es für jeden, der sein Ziel erreicht — unabhängig von Rang oder Schnelligkeit:</p>
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Wochenziel erreicht (≥ 100%)</span>
              <span className="text-yellow-400 font-bold text-base">1 Punkt</span>
            </div>
            <div className="border-t border-slate-600" />
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Monatsziel erreicht (≥ 100%)</span>
              <span className="text-yellow-400 font-bold text-base">10 Punkte</span>
            </div>
          </div>
        </div>
        <p className="text-slate-400 text-sm">Alle Teilnehmer die das Ziel einer Woche oder eines Monats erreichen, bekommen die Punkte — egal wann in der Woche sie eingetragen haben.</p>
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm text-slate-300 space-y-1">
          <p className="font-medium text-white">Wann werden Punkte gutgeschrieben?</p>
          <p><strong className="text-emerald-400">Laufende Woche / Monat:</strong> Sobald du dein Ziel erreichst, wird der Punkt sofort in der Community-Rangliste angezeigt.</p>
          <p><strong className="text-blue-400">Abgeschlossene Wochen / Monate:</strong> Punkte aus vergangenen Perioden werden automatisch beim nächsten Laden der Community-Seite nachgetragen — du musst nichts tun.</p>
        </div>
        <p className="text-slate-400 text-sm">Die Punkte aus allen Wochen und Monaten summieren sich in der <strong className="text-white">Gesamtrangliste</strong> (Community → Punkte-Tab).</p>
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-sm text-blue-300 flex gap-2">
          <span className="flex-shrink-0">📖</span>
          <span>Im <strong>Archiv</strong> (Community → Archiv-Tab) kannst du die Ergebnisse aller vergangenen Wochen und Monate einsehen.</span>
        </div>
      </div>
    ),
  },
  {
    question: 'Wird irgendwann etwas zurückgesetzt?',
    answer: (
      <div className="space-y-2">
        <p><strong className="text-white">Nein — es geht nichts verloren.</strong> Es gibt keinen echten Reset.</p>
        <p className="text-slate-400 text-sm">Jede Wochenbattle wird nach ihrem Ende im Archiv gespeichert und kann jederzeit im Community-Bereich (Archiv-Tab) nachgeschlagen werden. Alle Gewichtseinträge bleiben erhalten und fließen ins Gesamtziel ein.</p>
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm text-slate-300">
          <p className="font-medium text-white mb-1">Beispiel über zwei Wochen (Wochenziel 1 kg):</p>
          <p>KW 16: Fr 12.04 100 kg → Mo 21.04: 99 kg → <span className="text-emerald-400">1 kg = 100% ✓ 1 Punkt</span></p>
          <p>KW 17: Mo 21.04 99 kg → Mo 28.04: 98 kg → <span className="text-emerald-400">1 kg = 100% ✓ 1 Punkt</span></p>
          <p className="text-slate-400 mt-1">Gesamtfortschritt: 100 → 98 kg = 2 kg geschafft, 2 Punkte gesammelt.</p>
        </div>
      </div>
    ),
  },
  {
    question: 'Was passiert wenn ich montags keinen Eintrag mache?',
    answer: (
      <div className="space-y-2">
        <p>Kein Problem. Die App sucht für die Baseline automatisch den <strong className="text-white">letzten Eintrag bis einschließlich Montag 23:59 Uhr</strong>, maximal 8 Tage zurück. Du musst nicht zwingend montags wiegen.</p>
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm text-slate-300 space-y-1">
          <p><strong className="text-white">Beispiel KW 17 (Mo 20.04):</strong></p>
          <p>Di 15.04: 100 kg eingetragen (6 Tage vor Mo 20.04 ✓)</p>
          <p>→ Baseline für KW 17 = <span className="text-emerald-400">100 kg</span></p>
          <p className="mt-1">Do 24.04: 99,3 kg → Fortschritt wird gegen 100 kg gemessen</p>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-sm text-amber-300 flex gap-2">
          <span className="flex-shrink-0">⚠️</span>
          <span>Liegt der letzte Eintrag mehr als 8 Tage vor dem Montag, kann die App keine Baseline bilden — du wirst diese Woche nicht in der Battle gewertet.</span>
        </div>
      </div>
    ),
  },
  {
    question: 'Wie wird das Wochenziel festgelegt?',
    answer: (
      <div className="space-y-2">
        <p>Das Wochenziel legst du selbst beim Erstellen eines Ziels fest (z.B. 0,5 kg oder 1 kg pro Woche). Daraus berechnet die App automatisch:</p>
        <ul className="text-slate-400 text-sm space-y-1 list-disc list-inside">
          <li>Monatsziel: Wochenziel × 4,33</li>
          <li>Gesamtdauer in Wochen: Gesamtabnahme ÷ Wochenziel</li>
          <li>Zieldatum: Startdatum + berechnete Wochen</li>
        </ul>
      </div>
    ),
  },
  {
    question: 'Können Prozente über 100% gehen?',
    answer: (
      <div className="space-y-2">
        <p>Die <strong className="text-white">Prozentanzeige</strong> ist auf max. 100% begrenzt — damit Vergleiche in der Community fair bleiben.</p>
        <p className="text-slate-400 text-sm">Die tatsächlich abgenommenen Kilogramm werden aber immer vollständig angezeigt. Wenn du also 1,5 kg geschafft hast aber nur 1 kg Wochenziel hattest, siehst du "Abgenommen: 1,5 kg" und "100%" — nicht 150%. Für die Punktevergabe zählt nur: Ziel erreicht (≥ 100%) oder nicht.</p>
      </div>
    ),
  },
]

function FaqEntry({ item }: { item: FaqItem }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-slate-700/40 transition-colors"
      >
        <span className="font-medium text-white pr-4">{item.question}</span>
        {open
          ? <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
          : <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />}
      </button>
      {open && (
        <div className="px-5 pb-5 text-sm text-slate-300 border-t border-slate-700 pt-4">
          {item.answer}
        </div>
      )}
    </div>
  )
}

export default function FaqPage() {
  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-emerald-400" />
          Häufige Fragen
        </h1>
        <p className="text-slate-400 text-sm mt-0.5">Wie SlimPath deine Fortschritte berechnet</p>
      </div>

      <div className="space-y-3">
        {faqs.map((item, i) => (
          <FaqEntry key={i} item={item} />
        ))}
      </div>
    </div>
  )
}
