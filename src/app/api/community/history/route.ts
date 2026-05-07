import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getWeeklyHistory, getMonthlyHistory, getWeekNumber, getCurrentMonday } from '@/lib/battleHistory'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const type = searchParams.get('type') ?? 'weekly'
  const yearParam = searchParams.get('year')
  const periodParam = searchParams.get('period')

  const now = new Date()

  if (type === 'weekly') {
    const currentMonday = getCurrentMonday()
    const currentWeek = getWeekNumber(currentMonday)
    const currentYear = currentMonday.getFullYear()

    const year = yearParam ? parseInt(yearParam) : currentYear
    const week = periodParam ? parseInt(periodParam) : currentWeek

    const battle = await getWeeklyHistory(year, week)
    return NextResponse.json(battle)
  } else {
    const year = yearParam ? parseInt(yearParam) : now.getFullYear()
    const month = periodParam ? parseInt(periodParam) : now.getMonth() + 1

    const battle = await getMonthlyHistory(year, month)
    return NextResponse.json(battle)
  }
}
