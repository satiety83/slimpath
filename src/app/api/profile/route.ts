import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const updateSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  height: z.number().min(100).max(250).optional(),
  bio: z.string().max(300).optional(),
  isPublic: z.boolean().optional(),
  newPassword: z.string().min(6).optional(),
  currentPassword: z.string().optional(),
})

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, height: true, bio: true, isPublic: true, streak: true, createdAt: true, role: true, avatar: true },
  })

  return NextResponse.json(user)
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  try {
    const body = await req.json()
    const data = updateSchema.parse(body)

    const updateData: Record<string, unknown> = {}
    if (data.name !== undefined) updateData.name = data.name
    if (data.height !== undefined) updateData.height = data.height
    if (data.bio !== undefined) updateData.bio = data.bio
    if (data.isPublic !== undefined) updateData.isPublic = data.isPublic

    if (data.newPassword && data.currentPassword) {
      const user = await prisma.user.findUnique({ where: { id: userId } })
      if (!user) return NextResponse.json({ error: 'Benutzer nicht gefunden' }, { status: 404 })

      const valid = await bcrypt.compare(data.currentPassword, user.password)
      if (!valid) return NextResponse.json({ error: 'Aktuelles Passwort falsch' }, { status: 400 })

      updateData.password = await bcrypt.hash(data.newPassword, 12)
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: { id: true, email: true, name: true, height: true, bio: true, isPublic: true, streak: true },
    })

    return NextResponse.json(updated)
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.errors[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Interner Serverfehler' }, { status: 500 })
  }
}
