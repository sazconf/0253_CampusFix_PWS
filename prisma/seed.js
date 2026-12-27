// Idempotent category seeder: inserts the 6 fixed complaint categories using Prisma upsert().
// Safe to re-run multiple times without creating duplicate rows.
// Keywords: seed, prisma upsert, idempotent, complaint categories, database initialization
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const PREDEFINED_CATEGORIES = [
  {
    name: 'Electrical Problems',
    description: 'Lights, switches, power outlets and electrical installations.',
  },
  {
    name: 'Plumbing & Water',
    description: 'Leaking pipes, faucets, toilets, drainage and water supply.',
  },
  {
    name: 'Furniture & Fixtures',
    description: 'Desks, chairs, doors, windows, cabinets and other fixtures.',
  },
  {
    name: 'Building & Structural',
    description: 'Walls, ceilings, floors, roofs and structural damage.',
  },
  {
    name: 'Cleaning & Sanitation',
    description: 'Dirty facilities, waste disposal and restroom cleanliness.',
  },
  {
    name: 'IT & Network',
    description: 'Campus Wi-Fi, network connections, projectors and shared IT equipment.',
  },
];

async function seedCategories() {
  for (const category of PREDEFINED_CATEGORIES) {
    await prisma.complaintCategory.upsert({
      where: { name: category.name },
      update: { description: category.description },
      create: category,
    });
  }
  console.log(`Seeded ${PREDEFINED_CATEGORIES.length} predefined complaint categories.`);
}

seedCategories()
  .catch((error) => {
    console.error('Failed to seed complaint categories:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
