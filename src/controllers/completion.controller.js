// Completion workflow controller: handles completion reports, rework, status transitions, history, and private photo streaming.
// Keywords: completion controller, rework, status transition, history, binary photo streaming, sendBinary, async
const { sendSuccess, sendCreated, sendBinary } = require('../utils/response');
const completionService = require('../services/completion.service');

const completionController = {
  async submitReport(req, res, next) {
    try {
      const report = await completionService.submitReport(
        req.user,
        req.params.id,
        req.body.remark,
        req.file || null
      );
      return sendCreated(res, 'Completion report submitted successfully.', { report });
    } catch (error) {
      return next(error);
    }
  },

  async listReports(req, res, next) {
    try {
      const reports = await completionService.listReports(req.user, req.params.id);
      return sendSuccess(res, 'Completion reports retrieved successfully.', { reports });
    } catch (error) {
      return next(error);
    }
  },

  async requestRework(req, res, next) {
    try {
      const report = await completionService.requestRework(req.user.id, req.params.id, req.body.remark);
      return sendSuccess(res, 'Rework requested successfully.', { report });
    } catch (error) {
      return next(error);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const result = await completionService.updateStatus(req.user.id, req.params.id, req.body);
      return sendSuccess(res, 'Complaint status updated successfully.', result);
    } catch (error) {
      return next(error);
    }
  },

  async history(req, res, next) {
    try {
      const history = await completionService.getHistory(req.user, req.params.id);
      return sendSuccess(res, 'Complaint status history retrieved successfully.', { history });
    } catch (error) {
      return next(error);
    }
  },

  async complaintPhoto(req, res, next) {
    try {
      const media = await completionService.getComplaintPhoto(req.user, req.params.id);
      return sendBinary(res, media.buffer, media.contentType, media.filename);
    } catch (error) {
      return next(error);
    }
  },

  async completionReportPhoto(req, res, next) {
    try {
      const media = await completionService.getCompletionReportPhoto(req.user, req.params.id);
      return sendBinary(res, media.buffer, media.contentType, media.filename);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = completionController;
