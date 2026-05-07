import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })
  const role = (session.user as { role?: string }).role
  if (role !== 'ADMIN') return NextResponse.json({ error: 'Zugriff verweigert' }, { status: 403 })

  const [totalUsers, totalEntries, totalGoals, activeGoals] = await Promise.all([
    prisma.user.count(),
    prisma.weightEntry.count(),
    prisma.goal.count(),
    prisma.goal.count({ where: { isActive: true } }),
  ])

  const recentUsers = await prisma.user.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, email: true, createdAt: true, role: true },
  })

  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
  const activeThisMonth = await prisma.user.count({
    where: { lastEntry: { gte: thirtyDaysAgo } },
  })

  return NextResponse.json({
    totalUsers,
    totalEntries,
    totalGoals,
    activeGoals,
    activeThisMonth,
    recentUsers,
  })
}
