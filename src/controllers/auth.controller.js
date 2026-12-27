// Auth HTTP controller: thin layer delegating business rules to authService and returning JSON envelopes.
// Every handler is async so service Promises resolve before responding; try/catch forwards errors via next(error).
// Keywords: auth controller, register, login, refresh, logout, async, await, next(error), 201 created
const { sendSuccess, sendCreated } = require('../utils/response');
const authService = require('../services/auth.service');

const authController = {
  async register(req, res, next) {
    try {
      const user = await authService.register(req.body);
      return sendCreated(res, 'Reporter account registered successfully.', { user });
    } catch (error) {
      return next(error);
    }
  },

  async login(req, res, next) {
    try {
      const session = await authService.login(req.body);
      return sendSuccess(res, 'Login successful.', session);
    } catch (error) {
      return next(error);
    }
  },

  async refresh(req, res, next) {
    try {
      const session = await authService.refresh(req.body);
      return sendSuccess(res, 'Token refreshed successfully.', session);
    } catch (error) {
      return next(error);
    }
  },

  async logout(req, res, next) {
    try {
      const result = await authService.logout(req.body);
      return sendSuccess(res, 'Logged out successfully.', result);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = authController;
