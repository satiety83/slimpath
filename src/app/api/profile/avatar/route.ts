import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  try {
    const { avatar } = await req.json()

    if (!avatar || typeof avatar !== 'string') {
      return NextResponse.json({ error: 'Kein Bild übergeben' }, { status: 400 })
    }

    if (!avatar.startsWith('data:image/')) {
      return NextResponse.json({ error: 'Ungültiges Bildformat' }, { status: 400 })
    }

    // Limit to ~2MB base64
    if (avatar.length > 2_800_000) {
      return NextResponse.json({ error: 'Bild zu groß (max. 2 MB)' }, { status: 400 })
    }

    await prisma.user.update({
      where: { id: userId },
      data: { avatar },
    })

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Interner Serverfehler' }, { status: 500 })
  }
}

export async function DELETE() {
  const session = await getServerSession(authOptions)
  if (!session?.user) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const userId = (session.user as { id: string }).id

  await prisma.user.update({
    where: { id: userId },
    data: { avatar: null },
  })

  return NextResponse.json({ ok: true })
}
