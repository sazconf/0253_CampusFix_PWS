// Complaint repository: parameterized Prisma queries with combined AND filters, pagination, and transactional initial history.
// Keywords: repository, prisma, complaints, AND filter, pagination, Promise.all, $transaction, initial history
const { prisma } = require('../config/database');

const COMPLAINT_INCLUDE = {
  category: { select: { id: true, name: true, description: true } },
  reporter: { select: { id: true, name: true, email: true } },
  createdByAdmin: { select: { id: true, name: true, email: true } },
  assignment: {
    include: {
      technician: { select: { id: true, name: true, email: true } },
      assignedByAdmin: { select: { id: true, name: true, email: true } },
    },
  },
  completionReports: {
    include: {
      technician: { select: { id: true, name: true, email: true } },
      reviewedByAdmin: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
  },
};

const complaintRepository = {
  async findMany({ reporterId, search, status, categoryId, page = 1, perPage = 20 }, client = prisma) {
    const where = {
      ...(reporterId ? { reporterId } : {}),
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { location: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      client.complaint.findMany({
        where,
        include: COMPLAINT_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      client.complaint.count({ where }),
    ]);

    return { items, total };
  },

  findById(id, client = prisma) {
    return client.complaint.findUnique({
      where: { id },
      include: COMPLAINT_INCLUDE,
    });
  },

  // Atomic creation: inserts complaint AND its initial NULL -> UNDER_REVIEW status history row together.
  // Keywords: $transaction, initial status history, atomicity
  createWithInitialHistory({ complaintData, changedByUserId }) {
    return prisma.$transaction(async (tx) => {
      const created = await tx.complaint.create({
        data: complaintData,
        include: COMPLAINT_INCLUDE,
      });

      await tx.complaintStatusHistory.create({
        data: {
          complaintId: created.id,
          changedByUserId,
          oldStatus: null,
          newStatus: 'UNDER_REVIEW',
          remark: 'Complaint submitted.',
        },
      });

      return created;
    });
  },

  updateById(id, data, client = prisma) {
    return client.complaint.update({
      where: { id },
      data,
      include: COMPLAINT_INCLUDE,
    });
  },

  deleteById(id) {
    return prisma.complaint.delete({ where: { id } });
  },

  COMPLAINT_INCLUDE,
};

module.exports = complaintRepository;
