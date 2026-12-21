const { prisma } = require('../config/database');

const categoryRepository = {
  findAll(client = prisma) {
    return client.complaintCategory.findMany({
      select: { id: true, name: true, description: true },
      orderBy: { id: 'asc' },
    });
  },

  findById(id, client = prisma) {
    return client.complaintCategory.findUnique({
      where: { id },
      select: { id: true, name: true, description: true },
    });
  },
};

module.exports = categoryRepository;
