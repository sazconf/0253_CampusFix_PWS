// Admin User Management controller: handles HTTP I/O for CRUDS, status toggle, and soft deletion.
// Keywords: user controller, admin, cruds, pagination, soft delete, async, next(error)
const { sendSuccess, sendCreated } = require('../utils/response');
const userService = require('../services/user.service');

const userController = {
  async index(req, res, next) {
    try {
      const { users, pagination } = await userService.listUsers(req.query);
      return sendSuccess(res, 'Users retrieved successfully.', users, 200, { pagination });
    } catch (error) {
      return next(error);
    }
  },

  async show(req, res, next) {
    try {
      const user = await userService.getUserById(req.params.id);
      return sendSuccess(res, 'User retrieved successfully.', { user });
    } catch (error) {
      return next(error);
    }
  },

  async store(req, res, next) {
    try {
      const user = await userService.createUser(req.body);
      return sendCreated(res, 'User account created successfully.', { user });
    } catch (error) {
      return next(error);
    }
  },

  async update(req, res, next) {
    try {
      const user = await userService.updateUser(req.params.id, req.body);
      return sendSuccess(res, 'User account updated successfully.', { user });
    } catch (error) {
      return next(error);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const user = await userService.updateStatus(req.params.id, req.body.is_active);
      return sendSuccess(res, 'User status updated successfully.', { user });
    } catch (error) {
      return next(error);
    }
  },

  async destroy(req, res, next) {
    try {
      const user = await userService.deleteUser(req.params.id);
      return sendSuccess(res, 'User account soft-deleted successfully.', { user });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = userController;
