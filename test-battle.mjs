/**
 * Battle-Calculation Test
 * Erstellt 5 Testuser mit verschiedenen Eintragsmustern, berechnet
 * die Weekly/Monthly-Battle-Logik exakt wie battleHistory.ts und prüft die Ergebnisse.
 *
 * Ausführen: docker exec slimpath-app node /app/test-battle.mjs
 */

import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { Client } = require('pg')

const DB_URL = 'postgresql://slimpath:slimpath123@db:5432/slimpath_db'

// ── Datumshilfen ─────────────────────────────────────────────────────────────

function d(str) { return new Date(str + 'T12:00:00Z') } // Mittagszeit UTC

// Heute = 2026-04-27 (Montag KW18)
// KW17: Mo 20.04 – So 26.04.2026 (VERGANGEN)
// KW18: Mo 27.04 – So 03.05.2026 (AKTUELL)

const KW17_MON  = d('2026-04-20')
const KW18_MON  = d('2026-04-27')  // = nextMonday für KW17
const KW19_MON  = d('2026-05-04')

// ── Logik aus battleHistory.ts (exakt nachgebaut) ────────────────────────────

function lastEntryAtOrBefore(entries, refDate, notBefore) {
  return [...entries]
    .filter(e => {
      const t = new Date(e.date).getTime()
      if (t > refDate.getTime()) return false
      if (notBefore && t < notBefore.getTime()) return false
      return true
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date))[0]?.weight ?? null
}

function computeWeekly(entries, goal, weekStart) {
  const nextMonday = new Date(weekStart)
  nextMonday.setDate(nextMonday.getDate() + 7)

  const endOfMonday = new Date(weekStart)
  endOfMonday.setHours(23, 59, 59, 999)

  const goalStartDate = new Date(goal.start_date)

  let baseline
  if (goalStartDate >= weekStart) {
    baseline = goal.start_weight
  } else {
    const eightDaysAgo = new Date(weekStart)
    eightDaysAgo.setDate(eightDaysAgo.getDate() - 8)
    const windowStart = new Date(Math.max(eightDaysAgo.getTime(), goalStartDate.getTime()))
    baseline = lastEntryAtOrBefore(entries, endOfMonday, windowStart) ?? goal.start_weight
  }
  if (baseline === null) return null

  const endWeight = lastEntryAtOrBefore(entries, nextMonday, weekStart)
  if (endWeight === null) return null

  const lost = baseline - endWeight
  const progress = goal.weekly_target > 0
    ? Math.min(Math.max(Math.round((lost / goal.weekly_target) * 100), 0), 100)
    : 0
  const achieved = lost >= goal.weekly_target
  const points = achieved ? 1 : 0

  return { baseline, endWeight, lost: Math.round(lost * 100) / 100, progress, achieved, points }
}

function computeMonthly(entries, goal, year, month) {
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0)
  const monthEnd   = new Date(year, month, 0, 23, 59, 59, 999)

  const hasEntryThisMonth = entries.some(e => {
    const dt = new Date(e.date)
    return dt >= monthStart && dt <= monthEnd
  })
  if (!hasEntryThisMonth) return null

  const endWeight = [...entries]
    .filter(e => new Date(e.date) <= monthEnd)
    .sort((a, b) => new Date(b.date) - new Date(a.date))[0]?.weight ?? null
  if (endWeight === null) return null

  const goalStartDate = new Date(goal.start_date)
  const monthlyTarget = Math.round(goal.weekly_target * 4.33 * 10) / 10

  let baseline
  if (goalStartDate >= monthStart) {
    baseline = goal.start_weight
  } else {
    const fortyDaysAgo = new Date(monthStart)
    fortyDaysAgo.setDate(fortyDaysAgo.getDate() - 40)
    const baselineEntry = [...entries]
      .filter(e => new Date(e.date) <= monthStart && new Date(e.date) >= fortyDaysAgo)
      .sort((a, b) => new Date(b.date) - new Date(a.date))[0]
    baseline = baselineEntry?.weight ?? goal.start_weight
  }

  const lost = baseline - endWeight
  const progress = monthlyTarget > 0
    ? Math.min(Math.max(Math.round((lost / monthlyTarget) * 100), 0), 100)
    : 0
  const achieved = lost >= monthlyTarget
  const points = achieved ? 10 : 0

  return { baseline, endWeight, lost: Math.round(lost * 100) / 100, monthlyTarget, progress, achieved, points }
}

// ── Test-Runner ───────────────────────────────────────────────────────────────

const PASS = '✅'
const FAIL = '❌'

function expect(label, actual, expected) {
  const ok = actual === expected
  console.log(`  ${ok ? PASS : FAIL} ${label}: ${ok ? actual : `GOT ${actual}, EXPECTED ${expected}`}`)
  return ok
}

// ── DB-Setup ─────────────────────────────────────────────────────────────────

async function run() {
  const client = new Client({ connectionString: DB_URL })
  await client.connect()

  // Cleanup vorher
  await client.query(`DELETE FROM weight_entries WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@slimpath.test')`)
  await client.query(`DELETE FROM goals WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@slimpath.test')`)
  await client.query(`DELETE FROM users WHERE email LIKE 'test_%@slimpath.test'`)

  // Passwort-Hash (bcrypt für 'Test1234!')
  const pwHash = '$2a$10$YmFzZWxpbmVwYXNzd29yZHhheA.YmFzZWxpbmVwYXNzd29yZHhheA.'

  async function createUser(email, name, startWeight, weeklyTarget, targetWeight) {
    const ur = await client.query(
      `INSERT INTO users(id, email, name, password, is_public, streak, created_at, updated_at)
       VALUES(gen_random_uuid(), $1, $2, $3, true, 0, now(), now()) RETURNING id`,
      [email, name, pwHash]
    )
    const uid = ur.rows[0].id
    const startDate = new Date('2026-01-01')
    const weeksNeeded = Math.ceil((startWeight - targetWeight) / weeklyTarget)
    const targetDate = new Date(startDate)
    targetDate.setDate(targetDate.getDate() + weeksNeeded * 7)
    await client.query(
      `INSERT INTO goals(id, user_id, title, start_weight, target_weight, weekly_target, start_date, target_date, is_active, created_at, updated_at)
       VALUES(gen_random_uuid(), $1, 'Ziel', $2, $3, $4, $5, $6, true, now(), now())`,
      [uid, startWeight, targetWeight, weeklyTarget, startDate, targetDate]
    )
    return uid
  }

  async function addEntry(userId, dateStr, weight) {
    await client.query(
      `INSERT INTO weight_entries(id, user_id, weight, date, created_at)
       VALUES(gen_random_uuid(), $1, $2, $3, now())`,
      [userId, weight, dateStr + 'T12:00:00Z']
    )
  }

  async function getEntriesAndGoal(userId) {
    const eg = await client.query(
      `SELECT start_weight, target_weight, weekly_target, start_date FROM goals WHERE user_id=$1 AND is_active=true LIMIT 1`,
      [userId]
    )
    const ee = await client.query(
      `SELECT weight, date FROM weight_entries WHERE user_id=$1 ORDER BY date DESC`,
      [userId]
    )
    return { goal: eg.rows[0], entries: ee.rows }
  }

  // ── Testuser erstellen ────────────────────────────────────────────────────

  console.log('\n══════════════════════════════════════════════════')
  console.log('  SLIMPATH BATTLE-KALKULATION TEST')
  console.log('  Heute: 2026-04-27 (Montag KW18)')
  console.log('  KW17: 20.04–26.04 (VERGANGEN)')
  console.log('  KW18: 27.04–03.05 (AKTUELL)')
  console.log('══════════════════════════════════════════════════\n')

  let allOk = true
  function check(label, actual, expected) {
    const r = expect(label, actual, expected)
    if (!r) allOk = false
    return r
  }

  // ════════════════════════════════════════════════════════
  // SZENARIO 1: Eintrag vor KW17 + Eintrag während KW17
  // → KW17 MUSS als erreicht gelten
  // ════════════════════════════════════════════════════════
  console.log('📋 Szenario 1: Eintrag Mo KW16 (Apr 13) + Mi KW17 (Apr 22)')
  console.log('   Erwartung: KW17 ERREICHT (Baseline=Apr13, EndWeight=Apr22)')
  const u1 = await createUser('test_a@slimpath.test', 'TestA', 90, 0.5, 75)
  await addEntry(u1, '2026-04-13', 90.5)  // Mo KW16 → wird Baseline
  await addEntry(u1, '2026-04-22', 89.4)  // Mi KW17 → EndWeight
  const { goal: g1, entries: e1 } = await getEntriesAndGoal(u1)
  const r1 = computeWeekly(e1, g1, KW17_MON)
  console.log(`   baseline=${r1?.baseline}, endWeight=${r1?.endWeight}, lost=${r1?.lost} kg`)
  check('KW17 Ergebnis vorhanden', r1 !== null, true)
  check('KW17 Baseline = Apr13-Eintrag', r1?.baseline, 90.5)
  check('KW17 EndWeight = Apr22-Eintrag', r1?.endWeight, 89.4)
  check('KW17 progress = 100%', r1?.progress, 100)
  check('KW17 achieved = true', r1?.achieved, true)
  check('KW17 Punkte = 1', r1?.points, 1)
  console.log()

  // ════════════════════════════════════════════════════════
  // SZENARIO 2: NUR Montag KW17 eingetragen (User-Problem!)
  // → KW17 DARF NICHT als erreicht gelten (Baseline = EndWeight)
  // ════════════════════════════════════════════════════════
  console.log('📋 Szenario 2: NUR Eintrag Mo KW17 (Apr 20) – exakt das gemeldete Problem')
  console.log('   Erwartung: KW17 NICHT erreicht (kein Fortschritt messbar)')
  const u2 = await createUser('test_b@slimpath.test', 'TestB', 85, 0.5, 70)
  await addEntry(u2, '2026-04-20', 85.0)  // Mo KW17 → wird Baseline UND EndWeight
  const { goal: g2, entries: e2 } = await getEntriesAndGoal(u2)
  const r2 = computeWeekly(e2, g2, KW17_MON)
  console.log(`   baseline=${r2?.baseline}, endWeight=${r2?.endWeight}, lost=${r2?.lost} kg`)
  check('KW17 Ergebnis vorhanden', r2 !== null, true)
  check('KW17 lost = 0 (kein Fortschritt)', r2?.lost, 0)
  check('KW17 achieved = false', r2?.achieved, false)
  check('KW17 Punkte = 0', r2?.points, 0)
  console.log()

  // ════════════════════════════════════════════════════════
  // SZENARIO 3: Mo KW17 + Eintrag Di KW18
  // → KW17 NICHT erreicht, KW18 ERREICHT
  // (exakt: "Mo KW17 eingetragen, in KW18 auch eingetragen")
  // ════════════════════════════════════════════════════════
  console.log('📋 Szenario 3: Mo KW17 (Apr 20) + Di KW18 (Apr 28)')
  console.log('   Erwartung: KW17 NICHT erreicht, KW18 ERREICHT')
  const u3 = await createUser('test_c@slimpath.test', 'TestC', 80, 0.5, 65)
  await addEntry(u3, '2026-04-20', 80.0)  // Mo KW17
  await addEntry(u3, '2026-04-28', 79.2)  // Di KW18
  const { goal: g3, entries: e3 } = await getEntriesAndGoal(u3)
  const r3kw17 = computeWeekly(e3, g3, KW17_MON)
  const r3kw18 = computeWeekly(e3, g3, KW18_MON)
  console.log(`   KW17: baseline=${r3kw17?.baseline}, endWeight=${r3kw17?.endWeight}, lost=${r3kw17?.lost}`)
  console.log(`   KW18: baseline=${r3kw18?.baseline}, endWeight=${r3kw18?.endWeight}, lost=${r3kw18?.lost}`)
  check('KW17 lost = 0 (Apr28 liegt NACH nextMonday KW17)', r3kw17?.lost, 0)
  check('KW17 achieved = false', r3kw17?.achieved, false)
  check('KW17 Punkte = 0', r3kw17?.points, 0)
  check('KW18 Ergebnis vorhanden', r3kw18 !== null, true)
  check('KW18 Baseline = Apr20 (letzter Eintrag vor Mo KW18)', r3kw18?.baseline, 80.0)
  check('KW18 EndWeight = Apr28', r3kw18?.endWeight, 79.2)
  check('KW18 achieved = true (0.8 kg ≥ 0.5 kg)', r3kw18?.achieved, true)
  check('KW18 Punkte = 1', r3kw18?.points, 1)
  console.log()

  // ════════════════════════════════════════════════════════
  // SZENARIO 4: Mo KW17 + Mo KW18 (Eintrag GENAU am nextMonday)
  // → KW17 ERREICHT (nextMonday-Eintrag zählt noch für KW17-Fenster)
  // ════════════════════════════════════════════════════════
  console.log('📋 Szenario 4: Mo KW17 (Apr 20) + Mo KW18 (Apr 27, HEUTE)')
  console.log('   Erwartung: KW17 ERREICHT (Apr 27 = nextMonday, liegt noch im KW17-Fenster)')
  const u4 = await createUser('test_d@slimpath.test', 'TestD', 75, 0.5, 60)
  await addEntry(u4, '2026-04-20', 75.0)  // Mo KW17
  await addEntry(u4, '2026-04-27', 74.3)  // Mo KW18 (heute) → KW17 nextMonday = Apr 27
  const { goal: g4, entries: e4 } = await getEntriesAndGoal(u4)
  const r4kw17 = computeWeekly(e4, g4, KW17_MON)
  const r4kw18 = computeWeekly(e4, g4, KW18_MON)
  console.log(`   KW17: baseline=${r4kw17?.baseline}, endWeight=${r4kw17?.endWeight}, lost=${r4kw17?.lost}`)
  console.log(`   KW18: baseline=${r4kw18?.baseline}, endWeight=${r4kw18?.endWeight}, lost=${r4kw18?.lost}`)
  check('KW17 EndWeight = Apr27', r4kw17?.endWeight, 74.3)
  check('KW17 lost = 0.7', r4kw17?.lost, 0.7)
  check('KW17 achieved = true', r4kw17?.achieved, true)
  check('KW17 Punkte = 1', r4kw17?.points, 1)
  check('KW18 lost = 0 (Apr27 ist auch Baseline für KW18)', r4kw18?.lost, 0)
  check('KW18 Punkte = 0', r4kw18?.points, 0)
  console.log()

  // ════════════════════════════════════════════════════════
  // SZENARIO 5: Monatsziel April – erreicht vs. nicht erreicht
  // ════════════════════════════════════════════════════════
  console.log('📋 Szenario 5: Monatsziel April (weeklyTarget=0.5, monthlyTarget=2.2 kg)')

  // 5a: erreicht
  console.log('   5a) Eintrag Mar 28 + Apr 25 → 2.7 kg Verlust → ERREICHT')
  const u5a = await createUser('test_e@slimpath.test', 'TestE', 90, 0.5, 70)
  await addEntry(u5a, '2026-03-28', 88.5)  // Baseline für April
  await addEntry(u5a, '2026-04-25', 85.8)  // EndWeight April
  const { goal: g5a, entries: e5a } = await getEntriesAndGoal(u5a)
  const r5a = computeMonthly(e5a, g5a, 2026, 4)
  console.log(`   baseline=${r5a?.baseline}, endWeight=${r5a?.endWeight}, lost=${r5a?.lost}, target=${r5a?.monthlyTarget}`)
  check('April Baseline = Mär28-Eintrag', r5a?.baseline, 88.5)
  check('April EndWeight = Apr25-Eintrag', r5a?.endWeight, 85.8)
  check('April lost = 2.7', r5a?.lost, 2.7)
  check('April achieved = true', r5a?.achieved, true)
  check('April Punkte = 10', r5a?.points, 10)

  // 5b: nicht erreicht
  console.log('   5b) Eintrag Mar 28 + Apr 25 → 1.3 kg Verlust → NICHT erreicht')
  const u5b = await createUser('test_f@slimpath.test', 'TestF', 90, 0.5, 70)
  await addEntry(u5b, '2026-03-28', 88.5)
  await addEntry(u5b, '2026-04-25', 87.2)  // 1.3 kg < 2.2 kg Ziel
  const { goal: g5b, entries: e5b } = await getEntriesAndGoal(u5b)
  const r5b = computeMonthly(e5b, g5b, 2026, 4)
  console.log(`   baseline=${r5b?.baseline}, endWeight=${r5b?.endWeight}, lost=${r5b?.lost}, target=${r5b?.monthlyTarget}`)
  check('April achieved = false', r5b?.achieved, false)
  check('April Punkte = 0', r5b?.points, 0)
  console.log()

  // ── Cleanup ─────────────────────────────────────────────────────────────────
  await client.query(`DELETE FROM weight_entries WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@slimpath.test')`)
  await client.query(`DELETE FROM goals WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@slimpath.test')`)
  await client.query(`DELETE FROM users WHERE email LIKE 'test_%@slimpath.test'`)
  await client.end()

  // ── Zusammenfassung ──────────────────────────────────────────────────────────
  console.log('══════════════════════════════════════════════════')
  if (allOk) {
    console.log('✅ ALLE TESTS BESTANDEN – Kalkulation korrekt!')
  } else {
    console.log('❌ EINIGE TESTS FEHLGESCHLAGEN – Kalkulation prüfen!')
    process.exit(1)
  }
  console.log('══════════════════════════════════════════════════\n')
}

run().catch(e => { console.error(e); process.exit(1) })
