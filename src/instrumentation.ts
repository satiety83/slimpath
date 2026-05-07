export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { prisma } = await import('@/lib/prisma')
    const bcrypt = await import('bcryptjs')

    const existing = await prisma.user.findUnique({ where: { email: 'admin' } })
    if (!existing) {
      const hashed = await bcrypt.hash('admin', 12)
      await prisma.user.create({
        data: {
          email: 'admin',
          name: 'Admin',
          password: hashed,
          role: 'ADMIN',
          isPublic: false,
        },
      })
      console.log('[SlimPath] Admin-User angelegt: Login mit "admin" / "admin"')
    }

    // Alte Battle-Ergebnisse mit dem alten Rank-Punktesystem bereinigen.
    // Wochenbattle: max. 1 Punkt (neu), Monatsbattle: max. 10 Punkte (neu).
    // Einträge mit höheren Werten stammen aus dem alten Top-10-System → löschen,
    // damit sie beim nächsten Archiv-Aufruf korrekt neu berechnet werden.
    const { BattleType } = await import('@prisma/client')
    const staleCount = await prisma.battleResult.count({
      where: {
        OR: [
          { type: BattleType.WEEKLY,  points: { gt: 1  } },
          { type: BattleType.MONTHLY, points: { gt: 10 } },
        ],
      },
    })
    if (staleCount > 0) {
      await prisma.battleResult.deleteMany({
        where: {
          OR: [
            { type: BattleType.WEEKLY,  points: { gt: 1  } },
            { type: BattleType.MONTHLY, points: { gt: 10 } },
          ],
        },
      })
      console.log(`[SlimPath] ${staleCount} veraltete Battle-Ergebnisse (altes Punktesystem) bereinigt.`)
    }
  }
}
