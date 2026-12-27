// Assignment repository: enforces at most ONE current assignment row per complaint (complaint_id UNIQUE).
// Keywords: repository, prisma, assignments, upsert in place, $transaction, active tasks
const { prisma } = require('../config/database');
const { COMPLAINT_INCLUDE } = require('./complaint.repository');

const assignmentRepository = {
  findByComplaintId(complaintId, client = prisma) {
    return client.assignment.findUnique({
      where: { complaintId },
      include: { technician: { select: { id: true, name: true, email: true } } },
    });
  },

  // Transactional assign/reassign: updates existing assignment row in place and transitions UNDER_REVIEW -> ASSIGNED_IN_PROGRESS.
  // Keywords: $transaction, reassignment, single record, status history
  assignTransactional({ complaintId, technicianId, assignedByAdminId }) {
    return prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.findUnique({
        where: { id: complaintId },
        include: { assignment: true },
      });

      if (!complaint) return { notFound: true };
      if (complaint.status === 'COMPLETED' || complaint.status === 'CLOSED') {
        return { terminal: true, complaint };
      }

      const previousTechnicianId = complaint.assignment ? complaint.assignment.technicianId : null;
      const now = new Date();

      const assignment = complaint.assignment
        ? await tx.assignment.update({
            where: { complaintId },
            data: { technicianId, assignedByAdminId, assignedAt: now },
          })
        : await tx.assignment.create({
            data: { complaintId, technicianId, assignedByAdminId, assignedAt: now },
          });

      let statusChanged = false;
      if (complaint.status === 'UNDER_REVIEW') {
        await tx.complaint.update({
          where: { id: complaintId },
          data: { status: 'ASSIGNED_IN_PROGRESS' },
        });
        await tx.complaintStatusHistory.create({
          data: {
            complaintId,
            changedByUserId: assignedByAdminId,
            oldStatus: 'UNDER_REVIEW',
            newStatus: 'ASSIGNED_IN_PROGRESS',
            remark: 'Technician assigned.',
          },
        });
        statusChanged = true;
      }

      const updatedComplaint = await tx.complaint.findUnique({
        where: { id: complaintId },
        include: COMPLAINT_INCLUDE,
      });

      return {
        assignment,
        complaint: updatedComplaint,
        previousTechnicianId,
        statusChanged,
      };
    });
  },

  async findActiveTasksForTechnician({ technicianId, search, page = 1, perPage = 20 }, client = prisma) {
    const where = {
      status: 'ASSIGNED_IN_PROGRESS',
      assignment: { technicianId },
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
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      client.complaint.count({ where }),
    ]);

    return { items, total };
  },
};

module.exports = assignmentRepository;
