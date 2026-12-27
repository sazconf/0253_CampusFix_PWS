// Notification routes (/api/v1/notifications/*): user-scoped notification feed and idempotent mark-as-read.
// Keywords: notification routes, unread count, mark read, authenticated
const express = require('express');
const notificationController = require('../controllers/notification.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { validate } = require('../middleware/validate.middleware');
const { idParamSchema, paginationQuerySchema } = require('../validators/chat.validator');

const router = express.Router();

router.use(authenticate, authorize('REPORTER', 'ADMIN', 'TECHNICIAN'));

router.get('/', validate(paginationQuerySchema, 'query'), notificationController.index);
router.patch('/:id/read', validate(idParamSchema, 'params'), notificationController.markRead);

module.exports = router;
