// Central API router mounted under /api/v1 — aggregates every feature route module.
// Keywords: routes, express router, api v1, endpoints, dashboard, technician tasks, photo streaming
const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const categoryRoutes = require('./category.routes');
const userRoutes = require('./user.routes');
const complaintRoutes = require('./complaint.routes');
const notificationRoutes = require('./notification.routes');
const chatRoutes = require('./chat.routes');
const assignmentController = require('../controllers/assignment.controller');
const completionController = require('../controllers/completion.controller');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { validate } = require('../middleware/validate.middleware');
const { idParamSchema } = require('../validators/chat.validator');
const { technicianTasksQuerySchema } = require('../validators/complaint.validator');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/users', userRoutes);
router.use('/complaints', complaintRoutes);
router.use('/notifications', notificationRoutes);
router.use('/chat', chatRoutes);

router.get(
  '/completion-reports/:id/photo',
  authenticate,
  authorize('REPORTER', 'ADMIN', 'TECHNICIAN'),
  validate(idParamSchema, 'params'),
  completionController.completionReportPhoto
);

router.get(
  '/dashboard',
  authenticate,
  authorize('REPORTER', 'ADMIN', 'TECHNICIAN'),
  dashboardController.show
);

router.get(
  '/technician/tasks',
  authenticate,
  authorize('TECHNICIAN'),
  validate(technicianTasksQuerySchema, 'query'),
  assignmentController.tasks
);

module.exports = router;
