import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const createSchema = z.object({
  title: z.string().min(2).max(100),
  description: z.string().max(300).optional(),
  startWeight: z.number().min(20).max(500),
  targetWeight: z.number().min(20).max(500),
  weeklyTarget: z.number().min(0.1).max(10),
})

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id
  const { searchParams } = new URL(req.url)
  const trash = searchParams.get('trash') === 'true'

  const goals = await prisma.goal.findMany({
    where: trash
      ? { userId, deletedAt: { not: null } }
      : { userId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(goals)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  try {
    const body = await req.json()
    const data = createSchema.parse(body)

    const totalToLose = Math.abs(data.startWeight - data.targetWeight)
    const weeksNeeded = totalToLose / data.weeklyTarget
    const startDate = new Date()
    const targetDate = new Date(startDate)
    targetDate.setDate(targetDate.getDate() + Math.ceil(weeksNeeded * 7))

    // Deactivate any existing active goal (only one active goal at a time)
    await prisma.goal.updateMany({
      where: { userId, isActive: true, deletedAt: null },
      data: { isActive: false },
    })

    const goal = await prisma.goal.create({
      data: {
        userId,
        title: data.title,
        description: data.description,
        startWeight: data.startWeight,
        targetWeight: data.targetWeight,
        currentWeight: data.startWeight,
        weeklyTarget: data.weeklyTarget,
        startDate,
        targetDate,
        isActive: true,
      },
    })

    return NextResponse.json(goal, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    const msg = err instanceof Error ? err.message : String(err)
    console.error('POST /api/goals error:', msg)
    if (msg.includes('Foreign key')) {
      return NextResponse.json({ error: 'Session abgelaufen – bitte neu anmelden.' }, { status: 401 })
    }
    return NextResponse.json({ error: `Serverfehler: ${msg}` }, { status: 500 })
  }
}

const updateSchema = z.object({
  id: z.string(),
  restore: z.boolean().optional(),
  isActive: z.boolean().optional(),
  title: z.string().min(2).max(100).optional(),
  description: z.string().max(300).optional().nullable(),
  startWeight: z.number().min(20).max(500).optional(),
  targetWeight: z.number().min(20).max(500).optional(),
  weeklyTarget: z.number().min(0.1).max(10).optional(),
})

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  try {
    const body = await req.json()
    const data = updateSchema.parse(body)

    const goal = await prisma.goal.findFirst({ where: { id: data.id, userId } })
    if (!goal) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

    // Restore from trash
    if (data.restore) {
      // If restoring an active goal, deactivate the current active one first
      if (goal.isActive) {
        await prisma.goal.updateMany({
          where: { userId, isActive: true, deletedAt: null },
          data: { isActive: false },
        })
      }
      const restored = await prisma.goal.update({
        where: { id: data.id },
        data: { deletedAt: null },
      })
      return NextResponse.json(restored)
    }

    // Regular update
    const updateData: Record<string, unknown> = {}
    if (data.isActive !== undefined) updateData.isActive = data.isActive
    if (data.title !== undefined) updateData.title = data.title
    if (data.description !== undefined) updateData.description = data.description
    if (data.startWeight !== undefined) updateData.startWeight = data.startWeight
    if (data.targetWeight !== undefined) updateData.targetWeight = data.targetWeight
    if (data.weeklyTarget !== undefined) updateData.weeklyTarget = data.weeklyTarget

    const sw = data.startWeight ?? goal.startWeight
    const tw = data.targetWeight ?? goal.targetWeight
    const wt = data.weeklyTarget ?? goal.weeklyTarget
    if (data.startWeight !== undefined || data.targetWeight !== undefined || data.weeklyTarget !== undefined) {
      const weeksNeeded = Math.abs(sw - tw) / wt
      const targetDate = new Date(goal.startDate)
      targetDate.setDate(targetDate.getDate() + Math.ceil(weeksNeeded * 7))
      updateData.targetDate = targetDate
    }

    const updated = await prisma.goal.update({ where: { id: data.id }, data: updateData })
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
  const permanent = searchParams.get('permanent') === 'true'

  if (!id) return NextResponse.json({ error: 'ID fehlt' }, { status: 400 })

  const goal = await prisma.goal.findFirst({ where: { id, userId } })
  if (!goal) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

  if (permanent) {
    await prisma.goal.delete({ where: { id } })
  } else {
    // Soft delete – move to trash
    await prisma.goal.update({ where: { id }, data: { deletedAt: new Date() } })
  }

  return NextResponse.json({ success: true })
}
