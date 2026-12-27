// Completion workflow repository: manages completion_reports, rework updates, terminal transactions, and immutable history.
// Keywords: repository, prisma, completion_reports, rework, completeComplaintTransaction, closeComplaintTransaction, $transaction
const { prisma } = require('../config/database');

const completionRepository = {
  createReport(data, client = prisma) {
    return client.completionReport.create({
      data,
      include: {
        technician: { select: { id: true, name: true, email: true } },
        reviewedByAdmin: { select: { id: true, name: true, email: true } },
      },
    });
  },

  findReportsByComplaintId(complaintId, client = prisma) {
    return client.completionReport.findMany({
      where: { complaintId },
      include: {
        technician: { select: { id: true, name: true, email: true } },
        reviewedByAdmin: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
    });
  },

  findReportById(id, client = prisma) {
    return client.completionReport.findUnique({
      where: { id },
      include: {
        complaint: {
          include: { assignment: true },
        },
        technician: { select: { id: true, name: true, email: true } },
        reviewedByAdmin: { select: { id: true, name: true, email: true } },
      },
    });
  },

  findLatestPendingReport(complaintId, client = prisma) {
    return client.completionReport.findFirst({
      where: { complaintId, reviewStatus: 'PENDING' },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
    });
  },

  markReportRework({ reportId, adminId, remark }, client = prisma) {
    return client.completionReport.update({
      where: { id: reportId },
      data: {
        reviewStatus: 'REWORK_REQUESTED',
        reviewRemark: remark,
        reviewedByAdminId: adminId,
        reviewedAt: new Date(),
      },
      include: {
        technician: { select: { id: true, name: true, email: true } },
        reviewedByAdmin: { select: { id: true, name: true, email: true } },
      },
    });
  },

  // Atomic approval: marks report APPROVED, sets complaint COMPLETED, and appends immutable history row.
  completeComplaintTransaction({ complaintId, reportId, adminId, oldStatus, remark }) {
    return prisma.$transaction(async (tx) => {
      const updatedReport = await tx.completionReport.update({
        where: { id: reportId },
        data: {
          reviewStatus: 'APPROVED',
          reviewRemark: remark || null,
          reviewedByAdminId: adminId,
          reviewedAt: new Date(),
        },
      });

      const updatedComplaint = await tx.complaint.update({
        where: { id: complaintId },
        data: { status: 'COMPLETED' },
      });

      await tx.complaintStatusHistory.create({
        data: {
          complaintId,
          changedByUserId: adminId,
          oldStatus,
          newStatus: 'COMPLETED',
          remark: remark || 'Completion report approved.',
        },
      });

      return { updatedComplaint, updatedReport };
    });
  },

  // Atomic closure: sets complaint CLOSED with remark and appends immutable history row.
  closeComplaintTransaction({ complaintId, adminId, oldStatus, remark }) {
    return prisma.$transaction(async (tx) => {
      const updatedComplaint = await tx.complaint.update({
        where: { id: complaintId },
        data: {
          status: 'CLOSED',
          adminClosureRemark: remark,
        },
      });

      await tx.complaintStatusHistory.create({
        data: {
          complaintId,
          changedByUserId: adminId,
          oldStatus,
          newStatus: 'CLOSED',
          remark,
        },
      });

      return { updatedComplaint };
    });
  },

  findHistoryByComplaintId(complaintId, client = prisma) {
    return client.complaintStatusHistory.findMany({
      where: { complaintId },
      include: {
        changedByUser: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  },
};

module.exports = completionRepository;
