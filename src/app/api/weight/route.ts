import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const addSchema = z.object({
  weight: z.number().min(20).max(500),
  date: z.string().optional(),
  note: z.string().max(200).optional(),
})

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id
  const { searchParams } = new URL(req.url)
  const limit = parseInt(searchParams.get('limit') ?? '90')

  const entries = await prisma.weightEntry.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    take: limit,
  })

  return NextResponse.json(entries)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  try {
    const body = await req.json()
    const data = addSchema.parse(body)

    // If a date-only string ("YYYY-MM-DD") is provided for today, use the current
    // timestamp so the entry sorts as the most recent one for that day.
    // For past/future dates, use local midnight of that date (avoids UTC-offset shifts).
    let entryDate: Date
    if (!data.date) {
      entryDate = new Date()
    } else {
      const [year, month, day] = data.date.split('-').map(Number)
      const localDate = new Date(year, month - 1, day)
      const today = new Date()
      const isToday =
        localDate.getFullYear() === today.getFullYear() &&
        localDate.getMonth() === today.getMonth() &&
        localDate.getDate() === today.getDate()
      entryDate = isToday ? new Date() : localDate
    }

    const entry = await prisma.weightEntry.create({
      data: {
        userId,
        weight: data.weight,
        date: entryDate,
        note: data.note,
      },
    })

    // Update active goals with current weight
    await prisma.goal.updateMany({
      where: { userId, isActive: true, deletedAt: null },
      data: { currentWeight: data.weight },
    })

    // Update streak
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (user) {
      const lastEntry = user.lastEntry
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const yesterday = new Date(today)
      yesterday.setDate(yesterday.getDate() - 1)

      let newStreak = 1
      if (lastEntry) {
        const last = new Date(lastEntry)
        last.setHours(0, 0, 0, 0)
        if (last.getTime() === yesterday.getTime()) {
          newStreak = user.streak + 1
        } else if (last.getTime() === today.getTime()) {
          newStreak = user.streak
        }
      }

      await prisma.user.update({
        where: { id: userId },
        data: { lastEntry: entry.date, streak: newStreak },
      })
    }

    return NextResponse.json(entry, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    const msg = err instanceof Error ? err.message : String(err)
    console.error('POST /api/weight error:', msg)
    return NextResponse.json({ error: `Serverfehler: ${msg}` }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  try {
    const body = await req.json()
    const { id, weight, date, note } = z.object({
      id: z.string(),
      weight: z.number().min(20).max(500),
      date: z.string(),
      note: z.string().max(200).optional().nullable(),
    }).parse(body)

    const entry = await prisma.weightEntry.findFirst({ where: { id, userId } })
    if (!entry) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

    const [year, month, day] = date.split('-').map(Number)
    const localDate = new Date(year, month - 1, day)
    const today = new Date()
    const isToday =
      localDate.getFullYear() === today.getFullYear() &&
      localDate.getMonth() === today.getMonth() &&
      localDate.getDate() === today.getDate()
    const entryDate = isToday ? new Date() : localDate

    const updated = await prisma.weightEntry.update({
      where: { id },
      data: { weight, date: entryDate, note: note ?? null },
    })

    // Keep active goal's currentWeight in sync
    await prisma.goal.updateMany({
      where: { userId, isActive: true, deletedAt: null },
      data: { currentWeight: weight },
    })

    return NextResponse.json(updated)
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: `Serverfehler: ${msg}` }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (!id) return NextResponse.json({ error: 'ID fehlt' }, { status: 400 })

  const entry = await prisma.weightEntry.findFirst({ where: { id, userId } })
  if (!entry) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

  await prisma.weightEntry.delete({ where: { id } })
  return NextResponse.json({ success: true })
}
