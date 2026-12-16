import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { getConfiguredAdminEmails } from '../src/common/auth/admin-config.js';

const prisma = new PrismaClient();

export const DEV_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'dev@career-switch.local',
  name: 'Development User',
};

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function loadEnvFromWorkspace() {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const apiDir = resolve(currentDir, '..');
  const rootDir = resolve(apiDir, '..', '..');

  // Load .env.local files before .env so local overrides take precedence
  loadEnvFile(resolve(apiDir, '.env.local'));
  loadEnvFile(resolve(rootDir, '.env.local'));
  loadEnvFile(resolve(apiDir, '.env'));
  loadEnvFile(resolve(rootDir, '.env'));
}

async function main() {
  loadEnvFromWorkspace();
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

  console.log(`✅ Seeded valid user: ${user.name} (${user.id})`);

  const adminEmails = getConfiguredAdminEmails();
  if (adminEmails.length === 0) {
    console.log(
      'ℹ️  No ADMIN_EMAIL or ADMIN_EMAILS configured; skipping admin user seed. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local to create an admin.',
    );
    return;
  }

  const adminName = process.env.ADMIN_NAME?.trim() || 'Workspace Admin';
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!adminPassword || adminPassword.length < 12 || Buffer.byteLength(adminPassword) > 72) {
    throw new Error('Set ADMIN_PASSWORD to a strong password of at least 12 characters and at most 72 UTF-8 bytes.');
  }
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  for (const email of adminEmails) {
    await prisma.$transaction(async (tx) => {
      const account = await tx.user.upsert({
        where: { email },
        update: {
          passwordHash,
          ...(process.env.ADMIN_NAME?.trim() ? { name: adminName } : {}),
        },
        create: { email, name: adminName, role: 'ADMIN', tier: 'FREE', passwordHash },
        select: { role: true },
      });
      if (account.role !== 'ADMIN') {
        throw new Error('The bootstrap email already belongs to a regular account. Use an unused email for administrator provisioning.');
      }
    });
    console.log('Seeded administrator account.');
  }
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
