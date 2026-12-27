// PrismaClient singleton: reuses one connection pool across hot reloads and serverless invocations.
// Why: Prevents exhausting PostgreSQL max connections during development or traffic bursts.
// Keywords: prisma, database, singleton, connection pool, postgresql, disconnect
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

// Async because Prisma cleanly drains active sockets before returning a Promise.
async function disconnectDatabase() {
  await prisma.$disconnect();
}

module.exports = { prisma, disconnectDatabase };
