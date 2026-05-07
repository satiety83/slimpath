/**
 * Battle-Calculation Test (CommonJS, läuft mit Prisma-Client im Container)
 * docker exec slimpath-app node /app/test-battle.cjs
 */
'use strict'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

// ── Logik exakt aus battleHistory.ts ─────────────────────────────────────────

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
  nextMonday.setHours(23, 59, 59, 999)  // ganzer Montag inklusive (kein Zeitstempel-Problem)
  const endOfMonday = new Date(weekStart)
  endOfMonday.setHours(23, 59, 59, 999)
  const goalStartDate = new Date(goal.startDate)

  let baseline
  if (goalStartDate >= weekStart) {
    baseline = goal.startWeight
  } else {
    const eightDaysAgo = new Date(weekStart)
    eightDaysAgo.setDate(eightDaysAgo.getDate() - 8)
    const windowStart = new Date(Math.max(eightDaysAgo.getTime(), goalStartDate.getTime()))
    baseline = lastEntryAtOrBefore(entries, endOfMonday, windowStart) ?? goal.startWeight
  }
  if (baseline === null) return null

  const endWeight = lastEntryAtOrBefore(entries, nextMonday, weekStart)
  if (endWeight === null) return null

  const lost = baseline - endWeight
  const progress = goal.weeklyTarget > 0
    ? Math.min(Math.max(Math.round((lost / goal.weeklyTarget) * 100), 0), 100)
    : 0
  const achieved = lost >= goal.weeklyTarget
  return { baseline, endWeight, lost: Math.round(lost * 100) / 100, progress, achieved, points: achieved ? 1 : 0 }
}

function computeMonthly(entries, goal, year, month) {
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0)
  const monthEnd   = new Date(year, month, 0, 23, 59, 59, 999)

  const hasEntryThisMonth = entries.some(e => new Date(e.date) >= monthStart && new Date(e.date) <= monthEnd)
  if (!hasEntryThisMonth) return null

  const sortedDesc = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date))
  const endWeight = sortedDesc.find(e => new Date(e.date) <= monthEnd)?.weight ?? null
  if (endWeight === null) return null

  const goalStartDate = new Date(goal.startDate)
  const monthlyTarget = Math.round(goal.weeklyTarget * 4.33 * 10) / 10

  let baseline
  if (goalStartDate >= monthStart) {
    baseline = goal.startWeight
  } else {
    const fortyDaysAgo = new Date(monthStart)
    fortyDaysAgo.setDate(fortyDaysAgo.getDate() - 40)
    const baselineEntry = sortedDesc.find(
      e => new Date(e.date) <= monthStart && new Date(e.date) >= fortyDaysAgo
    )
    baseline = baselineEntry?.weight ?? goal.startWeight
  }

  const lost = baseline - endWeight
  const progress = monthlyTarget > 0
    ? Math.min(Math.max(Math.round((lost / monthlyTarget) * 100), 0), 100)
    : 0
  const achieved = lost >= monthlyTarget
  return { baseline, endWeight, lost: Math.round(lost * 100) / 100, monthlyTarget, progress, achieved, points: achieved ? 10 : 0 }
}

// ── Testhilfen ────────────────────────────────────────────────────────────────

let failures = 0
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  console.log(`  ${ok ? '✅' : '❌'} ${label}: ${ok ? actual : `GOT ${JSON.stringify(actual)}, EXPECTED ${JSON.stringify(expected)}`}`)
  if (!ok) failures++
}

async function createTestUser(email, name, startWeight, weeklyTarget, targetWeight) {
  const startDate = new Date('2026-01-01')
  const weeksNeeded = Math.ceil((startWeight - targetWeight) / weeklyTarget)
  const targetDate = new Date(startDate)
  targetDate.setDate(targetDate.getDate() + weeksNeeded * 7)

  const user = await prisma.user.create({
    data: {
      email, name,
      password: '$2a$10$dummyhashfortest000000000000000000000000000000000000000',
      isPublic: true,
      goals: {
        create: { title: 'Testziel', startWeight, targetWeight, weeklyTarget, startDate, targetDate, isActive: true }
      }
    },
    include: { goals: true }
  })
  return user
}

async function addEntry(userId, dateStr, weight) {
  await prisma.weightEntry.create({
    data: { userId, weight, date: new Date(dateStr + 'T12:00:00Z') }
  })
}

async function getUserData(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      goals: { where: { isActive: true }, take: 1 },
      entries: { orderBy: { date: 'desc' }, take: 90 }
    }
  })
  return { goal: user.goals[0], entries: user.entries }
}

// ── Haupttest ─────────────────────────────────────────────────────────────────

const KW17_MON = new Date('2026-04-20T00:00:00')
const KW18_MON = new Date('2026-04-27T00:00:00')

async function run() {
  // Aufräumen vorher
  await prisma.weightEntry.deleteMany({ where: { user: { email: { contains: '@slimpath.test' } } } })
  await prisma.goal.deleteMany({ where: { user: { email: { contains: '@slimpath.test' } } } })
  await prisma.user.deleteMany({ where: { email: { contains: '@slimpath.test' } } })

  console.log('\n══════════════════════════════════════════════════════')
  console.log('  SLIMPATH BATTLE-KALKULATION TEST')
  console.log('  Heute: 2026-04-27 Mo (KW18)')
  console.log('  KW17: Mo 20.04 – So 26.04 (VERGANGEN)')
  console.log('  KW18: Mo 27.04 – So 03.05 (AKTUELL)')
  console.log('══════════════════════════════════════════════════════\n')

  // ════════════════════════════════════════════════════════
  // SZENARIO 1: Eintrag VOR KW17 als Baseline + Eintrag IN KW17
  // → KW17 ERREICHT
  // ════════════════════════════════════════════════════════
  console.log('📋 Szenario 1: Eintrag Mo 13.04 (KW16) + Mi 22.04 (KW17)')
  console.log('   Erwartung: KW17 ERREICHT, 1 Punkt')
  const u1 = await createTestUser('test_a@slimpath.test', 'TestA', 90, 0.5, 75)
  await addEntry(u1.id, '2026-04-13', 90.5)   // Mo KW16 → wird Baseline für KW17
  await addEntry(u1.id, '2026-04-22', 89.4)   // Mi KW17 → EndWeight
  const { goal: g1, entries: e1 } = await getUserData(u1.id)
  const r1 = computeWeekly(e1, g1, KW17_MON)
  console.log(`   Baseline=${r1?.baseline} kg | EndWeight=${r1?.endWeight} kg | Lost=${r1?.lost} kg`)
  check('Baseline = Apr13-Eintrag (90.5)', r1?.baseline, 90.5)
  check('EndWeight = Apr22-Eintrag (89.4)', r1?.endWeight, 89.4)
  check('Lost = 1.1 kg', r1?.lost, 1.1)
  check('achieved = true (1.1 ≥ 0.5)', r1?.achieved, true)
  check('Punkte = 1', r1?.points, 1)

  // ════════════════════════════════════════════════════════
  // SZENARIO 2: NUR Montag KW17 eingetragen (der gemeldete Bug)
  // → KW17 NICHT erreicht (Baseline = EndWeight = gleicher Eintrag)
  // ════════════════════════════════════════════════════════
  console.log('\n📋 Szenario 2: NUR Mo 20.04 (KW17) – das gemeldete Problem')
  console.log('   Erwartung: KW17 NICHT erreicht, 0 Punkte')
  const u2 = await createTestUser('test_b@slimpath.test', 'TestB', 85, 0.5, 70)
  await addEntry(u2.id, '2026-04-20', 85.0)   // Mo KW17 → wird BEIDE: Baseline UND EndWeight
  const { goal: g2, entries: e2 } = await getUserData(u2.id)
  const r2 = computeWeekly(e2, g2, KW17_MON)
  console.log(`   Baseline=${r2?.baseline} kg | EndWeight=${r2?.endWeight} kg | Lost=${r2?.lost} kg`)
  console.log('   ℹ️  Erklärung: Mo-Eintrag ist Baseline, kein weiterer Eintrag → lost=0')
  check('Lost = 0 (Baseline = EndWeight)', r2?.lost, 0)
  check('achieved = false', r2?.achieved, false)
  check('Punkte = 0', r2?.points, 0)

  // ════════════════════════════════════════════════════════
  // SZENARIO 3: Mo KW17 + Eintrag Di KW18 (exaktes User-Szenario)
  // → KW17 NICHT erreicht (Apr28 liegt NACH nextMonday Apr27)
  // → KW18 ERREICHT (Apr20-Eintrag = Baseline für KW18)
  // ════════════════════════════════════════════════════════
  console.log('\n📋 Szenario 3: Mo 20.04 (KW17) + Di 28.04 (KW18)')
  console.log('   Erwartung: KW17 NICHT erreicht | KW18 ERREICHT – das ist korrekt!')
  const u3 = await createTestUser('test_c@slimpath.test', 'TestC', 80, 0.5, 65)
  await addEntry(u3.id, '2026-04-20', 80.0)   // Mo KW17
  await addEntry(u3.id, '2026-04-28', 79.2)   // Di KW18 (liegt NACH nextMonday Apr27)
  const { goal: g3, entries: e3 } = await getUserData(u3.id)
  const r3kw17 = computeWeekly(e3, g3, KW17_MON)
  const r3kw18 = computeWeekly(e3, g3, KW18_MON)
  console.log(`   KW17: Baseline=${r3kw17?.baseline} | EndWeight=${r3kw17?.endWeight} | Lost=${r3kw17?.lost}`)
  console.log(`   KW18: Baseline=${r3kw18?.baseline} | EndWeight=${r3kw18?.endWeight} | Lost=${r3kw18?.lost}`)
  check('KW17 lost = 0 (Apr28 zu spät für KW17-Fenster)', r3kw17?.lost, 0)
  check('KW17 achieved = false', r3kw17?.achieved, false)
  check('KW17 Punkte = 0', r3kw17?.points, 0)
  check('KW18 Baseline = Apr20 (8-Tage-Fenster)', r3kw18?.baseline, 80.0)
  check('KW18 EndWeight = Apr28', r3kw18?.endWeight, 79.2)
  check('KW18 Lost = 0.8 kg', r3kw18?.lost, 0.8)
  check('KW18 achieved = true (0.8 ≥ 0.5)', r3kw18?.achieved, true)
  check('KW18 Punkte = 1', r3kw18?.points, 1)

  // ════════════════════════════════════════════════════════
  // SZENARIO 4: Mo KW17 + Mo KW18 (HEUTE)
  // → KW17 ERREICHT (Apr27 = nextMonday für KW17, zählt noch!)
  // ════════════════════════════════════════════════════════
  console.log('\n📋 Szenario 4: Mo 20.04 (KW17) + Mo 27.04 (KW18, HEUTE)')
  console.log('   Erwartung: KW17 ERREICHT (Apr27 = nextMonday, liegt NOCH im KW17-Fenster)')
  const u4 = await createTestUser('test_d@slimpath.test', 'TestD', 75, 0.5, 60)
  await addEntry(u4.id, '2026-04-20', 75.0)   // Mo KW17
  await addEntry(u4.id, '2026-04-27', 74.3)   // Mo KW18 (HEUTE) – nextMonday für KW17
  const { goal: g4, entries: e4 } = await getUserData(u4.id)
  const r4kw17 = computeWeekly(e4, g4, KW17_MON)
  const r4kw18 = computeWeekly(e4, g4, KW18_MON)
  console.log(`   KW17: Baseline=${r4kw17?.baseline} | EndWeight=${r4kw17?.endWeight} | Lost=${r4kw17?.lost}`)
  console.log(`   KW18: Baseline=${r4kw18?.baseline} | EndWeight=${r4kw18?.endWeight} | Lost=${r4kw18?.lost}`)
  check('KW17 EndWeight = Apr27 (0.7 kg Verlust)', r4kw17?.lost, 0.7)
  check('KW17 achieved = true', r4kw17?.achieved, true)
  check('KW17 Punkte = 1', r4kw17?.points, 1)
  check('KW18 lost = 0 (Apr27 ist für KW18 Baseline UND EndWeight)', r4kw18?.lost, 0)
  check('KW18 Punkte = 0', r4kw18?.points, 0)

  // ════════════════════════════════════════════════════════
  // SZENARIO 5: Monatsziel April
  // ════════════════════════════════════════════════════════
  console.log('\n📋 Szenario 5: Monatsziel April (target = weeklyTarget 0.5 × 4.33 = 2.2 kg)')

  console.log('   5a) Mär28=88.5 | Apr25=85.8 → 2.7 kg Verlust → ERREICHT → 10 Punkte')
  const u5a = await createTestUser('test_e@slimpath.test', 'TestE', 90, 0.5, 70)
  await addEntry(u5a.id, '2026-03-28', 88.5)
  await addEntry(u5a.id, '2026-04-25', 85.8)
  const { goal: g5a, entries: e5a } = await getUserData(u5a.id)
  const r5a = computeMonthly(e5a, g5a, 2026, 4)
  console.log(`   Baseline=${r5a?.baseline} | EndWeight=${r5a?.endWeight} | Lost=${r5a?.lost} | Ziel=${r5a?.monthlyTarget}`)
  check('Baseline = Mär28-Eintrag', r5a?.baseline, 88.5)
  check('Lost = 2.7 kg', r5a?.lost, 2.7)
  check('achieved = true', r5a?.achieved, true)
  check('Punkte = 10', r5a?.points, 10)

  console.log('   5b) Mär28=88.5 | Apr25=87.2 → 1.3 kg Verlust → NICHT erreicht → 0 Punkte')
  const u5b = await createTestUser('test_f@slimpath.test', 'TestF', 90, 0.5, 70)
  await addEntry(u5b.id, '2026-03-28', 88.5)
  await addEntry(u5b.id, '2026-04-25', 87.2)
  const { goal: g5b, entries: e5b } = await getUserData(u5b.id)
  const r5b = computeMonthly(e5b, g5b, 2026, 4)
  console.log(`   Baseline=${r5b?.baseline} | EndWeight=${r5b?.endWeight} | Lost=${r5b?.lost} | Ziel=${r5b?.monthlyTarget}`)
  check('Lost = 1.3 kg', r5b?.lost, 1.3)
  check('achieved = false', r5b?.achieved, false)
  check('Punkte = 0', r5b?.points, 0)

  // ── Cleanup ─────────────────────────────────────────────────────────────────
  await prisma.weightEntry.deleteMany({ where: { user: { email: { contains: '@slimpath.test' } } } })
  await prisma.goal.deleteMany({ where: { user: { email: { contains: '@slimpath.test' } } } })
  await prisma.user.deleteMany({ where: { email: { contains: '@slimpath.test' } } })

  // ── Ergebnis ─────────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════')
  if (failures === 0) {
    console.log('✅ ALLE TESTS BESTANDEN – Kalkulation ist korrekt!')
  } else {
    console.log(`❌ ${failures} TEST(S) FEHLGESCHLAGEN – Kalkulation prüfen!`)
  }
  console.log('══════════════════════════════════════════════════════\n')

  await prisma.$disconnect()
  process.exit(failures > 0 ? 1 : 0)
}

run().catch(async e => {
  console.error(e)
  await prisma.$disconnect()
  process.exit(1)
})
