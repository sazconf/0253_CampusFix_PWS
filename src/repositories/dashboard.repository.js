// Dashboard repository: runs parallel Prisma count() aggregates via Promise.all for each role dashboard.
// Keywords: repository, prisma, dashboard, aggregation, Promise.all, count
const { prisma } = require('../config/database');

const dashboardRepository = {
  async getReporterSummary(reporterId) {
    const [total, underReview, assignedInProgress, completed, closed, recentComplaints] = await Promise.all([
      prisma.complaint.count({ where: { reporterId } }),
      prisma.complaint.count({ where: { reporterId, status: 'UNDER_REVIEW' } }),
      prisma.complaint.count({ where: { reporterId, status: 'ASSIGNED_IN_PROGRESS' } }),
      prisma.complaint.count({ where: { reporterId, status: 'COMPLETED' } }),
      prisma.complaint.count({ where: { reporterId, status: 'CLOSED' } }),
      prisma.complaint.findMany({
        where: { reporterId },
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    ]);

    return {
      counts: {
        total,
        under_review: underReview,
        assigned_in_progress: assignedInProgress,
        completed,
        closed,
      },
      recent_complaints: recentComplaints,
    };
  },

  async getAdminSummary() {
    const [
      total,
      underReview,
      assignedInProgress,
      completed,
      closed,
      totalEligibleUsers,
      reporters,
      technicians,
      activeUsers,
      recentComplaints,
    ] = await Promise.all([
      prisma.complaint.count(),
      prisma.complaint.count({ where: { status: 'UNDER_REVIEW' } }),
      prisma.complaint.count({ where: { status: 'ASSIGNED_IN_PROGRESS' } }),
      prisma.complaint.count({ where: { status: 'COMPLETED' } }),
      prisma.complaint.count({ where: { status: 'CLOSED' } }),
      prisma.user.count({ where: { deletedAt: null, role: { in: ['REPORTER', 'TECHNICIAN'] } } }),
      prisma.user.count({ where: { deletedAt: null, role: 'REPORTER' } }),
      prisma.user.count({ where: { deletedAt: null, role: 'TECHNICIAN' } }),
      prisma.user.count({ where: { deletedAt: null, isActive: true, role: { in: ['REPORTER', 'TECHNICIAN'] } } }),
      prisma.complaint.findMany({
        include: {
          category: { select: { id: true, name: true } },
          reporter: { select: { id: true, name: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    ]);

    return {
      complaints: {
        total,
        under_review: underReview,
        assigned_in_progress: assignedInProgress,
        completed,
        closed,
      },
      users: {
        total_eligible_users: totalEligibleUsers,
        reporters,
        technicians,
        active_users: activeUsers,
      },
      recent_complaints: recentComplaints,
    };
  },

  async getTechnicianSummary(technicianId) {
    const [
      activeAssignedTasks,
      completedTasks,
      closedTasks,
      totalReportsSubmitted,
      pendingReports,
      approvedReports,
      reworkRequested,
      recentTasks,
    ] = await Promise.all([
      prisma.complaint.count({ where: { status: 'ASSIGNED_IN_PROGRESS', assignment: { technicianId } } }),
      prisma.complaint.count({ where: { status: 'COMPLETED', assignment: { technicianId } } }),
      prisma.complaint.count({ where: { status: 'CLOSED', assignment: { technicianId } } }),
      prisma.completionReport.count({ where: { technicianId } }),
      prisma.completionReport.count({ where: { technicianId, reviewStatus: 'PENDING' } }),
      prisma.completionReport.count({ where: { technicianId, reviewStatus: 'APPROVED' } }),
      prisma.completionReport.count({ where: { technicianId, reviewStatus: 'REWORK_REQUESTED' } }),
      prisma.complaint.findMany({
        where: { status: 'ASSIGNED_IN_PROGRESS', assignment: { technicianId } },
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    ]);

    return {
      tasks: {
        active_assigned_tasks: activeAssignedTasks,
        completed_tasks: completedTasks,
        closed_tasks: closedTasks,
      },
      reports: {
        total_reports_submitted: totalReportsSubmitted,
        pending_reports: pendingReports,
        approved_reports: approvedReports,
        rework_requested: reworkRequested,
      },
      recent_tasks: recentTasks,
    };
  },
};

module.exports = dashboardRepository;
