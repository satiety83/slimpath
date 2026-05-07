import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import bcrypt from 'bcryptjs'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

async function requireAdmin() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  const role = (session.user as { role?: string }).role
  if (role !== 'ADMIN') return null
  return session
}

export async function GET() {
  if (!await requireAdmin()) {
    return NextResponse.json({ error: 'Zugriff verweigert' }, { status: 403 })
  }

  const users = await prisma.user.findMany({
    select: {
      id: true, email: true, name: true, role: true, isPublic: true,
      streak: true, createdAt: true, height: true,
      _count: { select: { entries: true, goals: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(users)
}

export async function DELETE(req: NextRequest) {
  if (!await requireAdmin()) {
    return NextResponse.json({ error: 'Zugriff verweigert' }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'ID fehlt' }, { status: 400 })

  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })
  if (user.role === 'ADMIN') return NextResponse.json({ error: 'Admin kann nicht gelöscht werden' }, { status: 400 })

  await prisma.user.delete({ where: { id } })
  return NextResponse.json({ success: true })
}

export async function PATCH(req: NextRequest) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Zugriff verweigert' }, { status: 403 })

  const body = await req.json()
  const { id, role, newPassword } = body as { id?: string; role?: string; newPassword?: string }

  if (!id) return NextResponse.json({ error: 'ID fehlt' }, { status: 400 })

  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

  // Prevent removing your own admin role
  const selfId = (session.user as { id?: string }).id
  if (role && role !== 'ADMIN' && id === selfId) {
    return NextResponse.json({ error: 'Eigene Admin-Rolle kann nicht entzogen werden' }, { status: 400 })
  }

  const updateData: Record<string, unknown> = {}
  if (role === 'ADMIN' || role === 'USER') updateData.role = role
  if (newPassword && newPassword.length >= 4) {
    updateData.password = await bcrypt.hash(newPassword, 12)
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'Keine Änderungen angegeben' }, { status: 400 })
  }

  const updated = await prisma.user.update({ where: { id }, data: updateData })
  return NextResponse.json({ id: updated.id, role: updated.role })
}
