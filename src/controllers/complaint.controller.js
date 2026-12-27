// Complaint controller: handles HTTP requests for listing, viewing, creating (with req.file), updating, and deleting.
// Keywords: complaint controller, cruds, req.file, multer, pagination, async, next(error)
const { sendSuccess, sendCreated } = require('../utils/response');
const complaintService = require('../services/complaint.service');

const complaintController = {
  async index(req, res, next) {
    try {
      const { complaints, pagination } = await complaintService.listComplaints(req.user, req.query);
      return sendSuccess(res, 'Complaints retrieved successfully.', complaints, 200, { pagination });
    } catch (error) {
      return next(error);
    }
  },

  async show(req, res, next) {
    try {
      const complaint = await complaintService.getComplaintById(req.user, req.params.id);
      return sendSuccess(res, 'Complaint retrieved successfully.', { complaint });
    } catch (error) {
      return next(error);
    }
  },

  async store(req, res, next) {
    try {
      const complaint = await complaintService.createComplaint(req.user, req.body, req.file || null);
      return sendCreated(res, 'Complaint submitted successfully.', { complaint });
    } catch (error) {
      return next(error);
    }
  },

  async update(req, res, next) {
    try {
      const complaint = await complaintService.updateComplaint(req.params.id, req.body);
      return sendSuccess(res, 'Complaint updated successfully.', { complaint });
    } catch (error) {
      return next(error);
    }
  },

  async destroy(req, res, next) {
    try {
      const result = await complaintService.deleteComplaint(req.params.id);
      return sendSuccess(res, 'Complaint permanently deleted.', result);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = complaintController;
