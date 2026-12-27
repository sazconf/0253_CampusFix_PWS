// Complaint & workflow routes (/api/v1/complaints/*): CRUDS, assignment, completion reports, rework, status, history, photo.
// Middleware order per route: authenticate -> authorize(roles) -> singlePhoto (if multipart) -> validate(zod) -> controller.
// Keywords: complaint routes, cruds, assign, completion report, rework, status, history, photo, multipart
const express = require('express');
const complaintController = require('../controllers/complaint.controller');
const assignmentController = require('../controllers/assignment.controller');
const completionController = require('../controllers/completion.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { validate } = require('../middleware/validate.middleware');
const { singlePhoto } = require('../middleware/upload.middleware');
const { idParamSchema } = require('../validators/chat.validator');
const {
  listComplaintsQuerySchema,
  createComplaintSchema,
  updateComplaintSchema,
  assignTechnicianSchema,
  submitReportSchema,
  reworkSchema,
  updateStatusSchema,
} = require('../validators/complaint.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('REPORTER', 'ADMIN'), validate(listComplaintsQuerySchema, 'query'), complaintController.index);
router.post(
  '/',
  authorize('REPORTER', 'ADMIN'),
  singlePhoto('photo'),
  validate(createComplaintSchema),
  complaintController.store
);
router.get(
  '/:id',
  authorize('REPORTER', 'ADMIN', 'TECHNICIAN'),
  validate(idParamSchema, 'params'),
  complaintController.show
);
router.patch(
  '/:id',
  authorize('ADMIN'),
  validate(idParamSchema, 'params'),
  validate(updateComplaintSchema),
  complaintController.update
);
router.delete('/:id', authorize('ADMIN'), validate(idParamSchema, 'params'), complaintController.destroy);

router.post(
  '/:id/assign',
  authorize('ADMIN'),
  validate(idParamSchema, 'params'),
  validate(assignTechnicianSchema),
  assignmentController.assign
);

router.post(
  '/:id/completion-report',
  authorize('TECHNICIAN'),
  validate(idParamSchema, 'params'),
  singlePhoto('photo'),
  validate(submitReportSchema),
  completionController.submitReport
);
router.get(
  '/:id/completion-reports',
  authorize('REPORTER', 'ADMIN', 'TECHNICIAN'),
  validate(idParamSchema, 'params'),
  completionController.listReports
);
router.post(
  '/:id/rework',
  authorize('ADMIN'),
  validate(idParamSchema, 'params'),
  validate(reworkSchema),
  completionController.requestRework
);
router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  completionController.updateStatus
);
router.get(
  '/:id/history',
  authorize('REPORTER', 'ADMIN', 'TECHNICIAN'),
  validate(idParamSchema, 'params'),
  completionController.history
);
router.get(
  '/:id/photo',
  authorize('REPORTER', 'ADMIN', 'TECHNICIAN'),
  validate(idParamSchema, 'params'),
  completionController.complaintPhoto
);

module.exports = router;
