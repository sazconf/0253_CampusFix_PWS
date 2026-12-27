// Out-of-band CLI Admin provisioning script (never exposed via HTTP API).
// Why: Prevents public registration or privilege escalation to ADMIN role.
// Keywords: admin seed, cli provisioning, bcrypt, rbac security, out-of-band
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function parseArg(flag) {
  const prefix = `${flag}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : '';
}

function hasFlag(flag) {
  return process.argv.includes(flag);
}

// Async because database lookup/count/create and bcrypt.hash() are all asynchronous operations.
// Keywords: async, await, admin creation, password hashing
async function seedAdmin() {
  const name = parseArg('--name') || (process.env.ADMIN_SEED_NAME || '').trim();
  const email = (parseArg('--email') || (process.env.ADMIN_SEED_EMAIL || '').trim()).toLowerCase();
  const password = parseArg('--password') || process.env.ADMIN_SEED_PASSWORD || '';
  const allowAdditional = hasFlag('--allow-additional');
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);

  if (!name || !email || !password) {
    throw new Error(
      'Usage: node prisma/seed-admin.js --name="Admin Name" --email="admin@campusfix.local" --password="StrongPassword" [--allow-additional]\n' +
        'Or set ADMIN_SEED_NAME, ADMIN_SEED_EMAIL, and ADMIN_SEED_PASSWORD in .env.'
    );
  }

  if (password.trim().length < 8) {
    throw new Error('Admin password must contain at least 8 non-whitespace characters.');
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Invalid email format provided for Admin account.');
  }

  const existingByEmail = await prisma.user.findUnique({ where: { email } });
  if (existingByEmail) {
    console.log(`Skipped: user with email "${email}" already exists (id=${existingByEmail.id}).`);
    return;
  }

  if (!allowAdditional) {
    const activeAdminCount = await prisma.user.count({
      where: { role: 'ADMIN', isActive: true, deletedAt: null },
    });
    if (activeAdminCount > 0) {
      console.log(
        `Skipped: ${activeAdminCount} active ADMIN account(s) already exist. Pass --allow-additional to create another.`
      );
      return;
    }
  }

  const passwordHash = await bcrypt.hash(password, Number.isFinite(rounds) && rounds >= 4 ? rounds : 10);

  const admin = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: 'ADMIN',
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  console.log('Provisioned ADMIN account out-of-band:', admin);
}

seedAdmin()
  .catch((error) => {
    console.error('Admin provisioning failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
