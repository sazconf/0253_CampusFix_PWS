// Technician assignment business logic: enforces active TECHNICIAN, blocks terminal states, updates single row in place,
// transitions UNDER_REVIEW -> ASSIGNED_IN_PROGRESS, and notifies new & previous technicians + reporter.
// Keywords: assignment service, reassign, notification trigger, terminal state 409, async, await
const AppError = require('../utils/appError');
const userRepository = require('../repositories/user.repository');
const assignmentRepository = require('../repositories/assignment.repository');
const notificationService = require('./notification.service');
const { serializeComplaint } = require('./complaint.service');

const assignmentService = {
  async assignTechnician(adminId, complaintId, technicianId) {
    const technician = await userRepository.findById(technicianId);
    if (!technician || technician.deletedAt !== null || !technician.isActive || technician.role !== 'TECHNICIAN') {
      throw AppError.unprocessableEntity('Validation failed.', {
        technician_id: ['Selected user must be an active TECHNICIAN account.'],
      });
    }

    const result = await assignmentRepository.assignTransactional({
      complaintId,
      technicianId,
      assignedByAdminId: adminId,
    });

    if (result.notFound) {
      throw AppError.notFound('Complaint not found.');
    }
    if (result.terminal) {
      throw AppError.conflict(`Cannot assign a technician to a ${result.complaint.status} complaint.`);
    }

    const { complaint, previousTechnicianId, statusChanged } = result;

    if (previousTechnicianId && previousTechnicianId !== technicianId) {
      await notificationService.notifyUser({
        userId: previousTechnicianId,
        complaintId: complaint.id,
        title: 'Task Unassigned',
        message: `Complaint #${complaint.id} (${complaint.title}) has been reassigned to another technician.`,
      });
    }

    if (!previousTechnicianId || previousTechnicianId !== technicianId) {
      await notificationService.notifyUser({
        userId: technicianId,
        complaintId: complaint.id,
        title: previousTechnicianId ? 'Task Reassigned' : 'New Task Assigned',
        message: `Complaint #${complaint.id} (${complaint.title}) has been assigned to you.`,
      });
    }

    if (statusChanged && complaint.reporterId) {
      await notificationService.notifyUser({
        userId: complaint.reporterId,
        complaintId: complaint.id,
        title: 'Complaint Status Updated',
        message: `Your complaint #${complaint.id} (${complaint.title}) is now ASSIGNED_IN_PROGRESS.`,
      });
    }

    return serializeComplaint(complaint);
  },

  async listTechnicianTasks(technicianId, { search, keyword, page = 1, per_page: perPage = 20 }) {
    const effectiveSearch = search || keyword || undefined;
    const { items, total } = await assignmentRepository.findActiveTasksForTechnician({
      technicianId,
      search: effectiveSearch,
      page,
      perPage,
    });

    return {
      tasks: items.map(serializeComplaint),
      pagination: {
        page,
        per_page: perPage,
        total,
        total_pages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  },
};

module.exports = assignmentService;
