// Completion report, rework loop, status state-machine, history, and authenticated private photo streaming service.
// Keywords: completion service, rework, state machine, terminal state 409, immutable history, photo streaming, async
const AppError = require('../utils/appError');
const storage = require('../config/storage');
const { validateImageFile, buildStorageKey, guessMimeFromKey } = require('../utils/imageValidator');
const complaintRepository = require('../repositories/complaint.repository');
const completionRepository = require('../repositories/completion.repository');
const notificationService = require('./notification.service');
const { assertComplaintAccess, serializeReport } = require('./complaint.service');

const completionService = {
  // Async: uploads mandatory photo first; if DB insert fails, deletes uploaded photo to avoid orphans.
  async submitReport(authUser, complaintId, remark, file) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }

    if (!complaint.assignment || complaint.assignment.technicianId !== authUser.id) {
      throw AppError.forbidden('Only the currently assigned technician can submit a completion report.');
    }

    if (complaint.status !== 'ASSIGNED_IN_PROGRESS') {
      throw AppError.conflict('Completion reports can only be submitted while status is ASSIGNED_IN_PROGRESS.');
    }

    const validatedImage = validateImageFile(file, { required: true, fieldName: 'photo' });
    const uploadedKey = buildStorageKey('completions', validatedImage.extension);
    await storage.uploadFile(uploadedKey, validatedImage.buffer, validatedImage.mimeType);

    try {
      const report = await completionRepository.createReport({
        complaintId,
        technicianId: authUser.id,
        photoPath: uploadedKey,
        remark,
        reviewStatus: 'PENDING',
      });

      await notificationService.notifyActiveAdmins({
        complaintId,
        title: 'Completion Report Submitted',
        message: `Technician submitted a completion report for complaint #${complaintId} (${complaint.title}).`,
      });

      return serializeReport(report);
    } catch (error) {
      await storage.deleteFiles([uploadedKey]);
      throw error;
    }
  },

  async listReports(authUser, complaintId) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }
    assertComplaintAccess(complaint, authUser);

    const reports = await completionRepository.findReportsByComplaintId(complaintId);
    return reports.map(serializeReport);
  },

  async requestRework(adminId, complaintId, remark) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }
    if (complaint.status !== 'ASSIGNED_IN_PROGRESS') {
      throw AppError.conflict('Rework can only be requested while status is ASSIGNED_IN_PROGRESS.');
    }

    const pendingReport = await completionRepository.findLatestPendingReport(complaintId);
    if (!pendingReport) {
      throw AppError.conflict('No PENDING completion report exists to request rework on.');
    }

    const updatedReport = await completionRepository.markReportRework({
      reportId: pendingReport.id,
      adminId,
      remark,
    });

    if (complaint.assignment?.technicianId) {
      await notificationService.notifyUser({
        userId: complaint.assignment.technicianId,
        complaintId,
        title: 'Rework Requested',
        message: `Admin requested rework on complaint #${complaintId} (${complaint.title}): ${remark}`,
      });
    }

    return serializeReport(updatedReport);
  },

  // State machine: COMPLETED needs PENDING report; CLOSED needs mandatory remark; terminal states throw 409.
  async updateStatus(adminId, complaintId, { status, remark }) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }

    if (complaint.status === 'COMPLETED' || complaint.status === 'CLOSED') {
      throw AppError.conflict(`Complaint is already in terminal status ${complaint.status} and cannot be reopened.`);
    }

    if (status === 'COMPLETED') {
      if (complaint.status !== 'ASSIGNED_IN_PROGRESS') {
        throw AppError.conflict('Only ASSIGNED_IN_PROGRESS complaints can be marked COMPLETED.');
      }
      const pendingReport = await completionRepository.findLatestPendingReport(complaintId);
      if (!pendingReport) {
        throw AppError.conflict('Cannot mark COMPLETED without a PENDING completion report.');
      }

      await completionRepository.completeComplaintTransaction({
        complaintId,
        reportId: pendingReport.id,
        adminId,
        oldStatus: complaint.status,
        remark,
      });

      if (complaint.reporterId) {
        await notificationService.notifyUser({
          userId: complaint.reporterId,
          complaintId,
          title: 'Complaint Completed',
          message: `Your complaint #${complaintId} (${complaint.title}) has been marked COMPLETED.`,
        });
      }

      return { complaint_id: complaintId, old_status: complaint.status, new_status: 'COMPLETED' };
    }

    // status === 'CLOSED'
    if (!remark || remark.trim().length < 3) {
      throw AppError.unprocessableEntity('Validation failed.', {
        remark: ['A non-empty closure remark is mandatory when closing a complaint.'],
      });
    }

    await completionRepository.closeComplaintTransaction({
      complaintId,
      adminId,
      oldStatus: complaint.status,
      remark: remark.trim(),
    });

    if (complaint.reporterId) {
      await notificationService.notifyUser({
        userId: complaint.reporterId,
        complaintId,
        title: 'Complaint Closed',
        message: `Your complaint #${complaintId} (${complaint.title}) has been CLOSED. Remark: ${remark.trim()}`,
      });
    }

    return {
      complaint_id: complaintId,
      old_status: complaint.status,
      new_status: 'CLOSED',
      admin_closure_remark: remark.trim(),
    };
  },

  async getHistory(authUser, complaintId) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }
    assertComplaintAccess(complaint, authUser);

    const history = await completionRepository.findHistoryByComplaintId(complaintId);
    return history.map((h) => ({
      id: h.id,
      complaint_id: h.complaintId,
      changed_by_user_id: h.changedByUserId,
      changed_by_user: h.changedByUser,
      old_status: h.oldStatus,
      new_status: h.newStatus,
      remark: h.remark,
      created_at: h.createdAt,
    }));
  },

  async getComplaintPhoto(authUser, complaintId) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }
    assertComplaintAccess(complaint, authUser);
    if (!complaint.photoPath) {
      throw AppError.notFound('No photo attached to this complaint.');
    }

    const buffer = await storage.downloadFile(complaint.photoPath);
    return {
      buffer,
      contentType: guessMimeFromKey(complaint.photoPath),
      filename: complaint.photoPath.split('/').pop(),
    };
  },

  async getCompletionReportPhoto(authUser, reportId) {
    const report = await completionRepository.findReportById(reportId);
    if (!report) {
      throw AppError.notFound('Completion report not found.');
    }
    assertComplaintAccess(report.complaint, authUser);

    const buffer = await storage.downloadFile(report.photoPath);
    return {
      buffer,
      contentType: guessMimeFromKey(report.photoPath),
      filename: report.photoPath.split('/').pop(),
    };
  },
};

module.exports = completionService;
