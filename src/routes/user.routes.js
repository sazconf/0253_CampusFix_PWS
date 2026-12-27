// Admin-only User Management routes (/api/v1/users/*): router.use() applies authenticate + ADMIN RBAC to all routes.
// Keywords: user routes, admin only, rbac, cruds, soft delete, router.use
const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { validate } = require('../middleware/validate.middleware');
const { idParamSchema } = require('../validators/chat.validator');
const {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
} = require('../validators/user.validator');

const router = express.Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', validate(listUsersQuerySchema, 'query'), userController.index);
router.post('/', validate(createUserSchema), userController.store);
router.get('/:id', validate(idParamSchema, 'params'), userController.show);
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateUserSchema), userController.update);
router.patch(
  '/:id/status',
  validate(idParamSchema, 'params'),
  validate(updateUserStatusSchema),
  userController.updateStatus
);
router.delete('/:id', validate(idParamSchema, 'params'), userController.destroy);

module.exports = router;
