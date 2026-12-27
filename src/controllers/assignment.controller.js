// Assignment controller: handles Admin technician assignment and Technician active task listing.
// Keywords: assignment controller, assign technician, technician tasks, async, next(error)
const { sendSuccess } = require('../utils/response');
const assignmentService = require('../services/assignment.service');

const assignmentController = {
  async assign(req, res, next) {
    try {
      const complaint = await assignmentService.assignTechnician(
        req.user.id,
        req.params.id,
        req.body.technician_id
      );
      return sendSuccess(res, 'Technician assigned successfully.', { complaint });
    } catch (error) {
      return next(error);
    }
  },

  async tasks(req, res, next) {
    try {
      const { tasks, pagination } = await assignmentService.listTechnicianTasks(req.user.id, req.query);
      return sendSuccess(res, 'Assigned tasks retrieved successfully.', tasks, 200, { pagination });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = assignmentController;
