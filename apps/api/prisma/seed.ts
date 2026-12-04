import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const DEV_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'dev@career-switch.local',
  name: 'Development User',
};

export const ADMIN_USER = {
  email: 'neerajramachandran30@gmail.com',
  name: 'Neeraj Ramachandran',
};

async function main() {
  console.log('🌱 Seeding database...');

  const user = await prisma.user.upsert({
    where: { id: DEV_USER.id },
    update: {
      email: DEV_USER.email,
      name: DEV_USER.name,
    },
    create: {
      id: DEV_USER.id,
      email: DEV_USER.email,
      name: DEV_USER.name,
      role: 'USER',
      tier: 'FREE',
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: ADMIN_USER.email },
    update: {
      role: 'ADMIN',
    },
    create: {
      email: ADMIN_USER.email,
      name: ADMIN_USER.name,
      role: 'ADMIN',
      tier: 'FREE',
    },
  });

  console.log(`✅ Seeded valid user: ${user.name} (${user.id})`);
  console.log(`✅ Seeded admin user: ${admin.email} (${admin.role})`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
