import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { DashboardClient } from './DashboardClient'

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/login')

  const userId = (session.user as { id: string }).id

  const [user, entries, goals] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, height: true, streak: true, lastEntry: true, createdAt: true },
    }),
    prisma.weightEntry.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 60,
    }),
    prisma.goal.findMany({
      where: { userId, isActive: true, deletedAt: null },
      take: 1,
    }),
  ])

  return (
    <DashboardClient
      user={user}
      entries={entries.map((e) => ({ ...e, date: e.date.toISOString() }))}
      activeGoal={goals[0] ? {
        id: goals[0].id,
        title: goals[0].title,
        startWeight: goals[0].startWeight,
        targetWeight: goals[0].targetWeight,
        currentWeight: goals[0].currentWeight,
        startDate: goals[0].startDate.toISOString(),
        targetDate: goals[0].targetDate.toISOString(),
      } : null}
      userName={session.user.name ?? ''}
    />
  )
}
