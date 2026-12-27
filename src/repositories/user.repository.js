// User repository (Prisma data access layer): isolates all SQL/ORM queries on the users table.
// Keywords: repository, prisma, user queries, soft delete, transaction, Promise.all, pagination
const { prisma } = require('../config/database');

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

const userRepository = {
  findById(id, client = prisma) {
    return client.user.findUnique({ where: { id } });
  },

  findByEmail(email, client = prisma) {
    return client.user.findUnique({ where: { email: String(email).toLowerCase() } });
  },

  findActiveAdmins(client = prisma) {
    return client.user.findMany({
      where: { role: 'ADMIN', isActive: true, deletedAt: null },
      select: { id: true, name: true, email: true },
    });
  },

  create(data, client = prisma) {
    return client.user.create({
      data: { ...data, email: String(data.email).toLowerCase() },
      select: PUBLIC_USER_SELECT,
    });
  },

  async findManagedUsers({ search, role, page = 1, perPage = 20 }, client = prisma) {
    const where = {
      deletedAt: null,
      role: role ? role : { in: ['REPORTER', 'TECHNICIAN'] },
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      client.user.findMany({
        where,
        select: PUBLIC_USER_SELECT,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      client.user.count({ where }),
    ]);

    return { items, total };
  },

  updateById(id, data, client = prisma) {
    const payload = { ...data };
    if (payload.email) payload.email = String(payload.email).toLowerCase();
    return client.user.update({
      where: { id },
      data: payload,
      select: PUBLIC_USER_SELECT,
    });
  },

  // Atomic transaction: soft-deletes user AND revokes all active refresh tokens together.
  // Keywords: prisma $transaction, atomicity, soft delete, token revocation
  softDeleteAndRevoke(id) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
        select: PUBLIC_USER_SELECT,
      });
      await tx.authToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return updated;
    });
  },

  updateStatusAndMaybeRevoke(id, isActive) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { isActive },
        select: PUBLIC_USER_SELECT,
      });
      if (!isActive) {
        await tx.authToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return updated;
    });
  },

  PUBLIC_USER_SELECT,
};

module.exports = userRepository;
