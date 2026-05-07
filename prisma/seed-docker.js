// CommonJS seed script for Docker (no ts-node needed)
const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  // Always upsert admin with email='admin' / password='admin'
  const adminPassword = await bcrypt.hash('admin', 12)
  await prisma.user.upsert({
    where: { email: 'admin' },
    update: { role: 'ADMIN', isPublic: false },
    create: {
      email: 'admin',
      name: 'Admin',
      password: adminPassword,
      role: 'ADMIN',
      isPublic: false,
    },
  })
  console.log('Admin ready: login "admin" / "admin"')

  console.log('Seed complete!')
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
