const { PrismaClient } = require('@prisma/client');
const { env } = require('./env');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__campusFixPrisma ||
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (!env.isProduction) {
  globalForPrisma.__campusFixPrisma = prisma;
}

async function disconnectDatabase() {
  await prisma.$disconnect();
}

module.exports = { prisma, disconnectDatabase };
