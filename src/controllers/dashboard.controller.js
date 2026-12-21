const { sendSuccess } = require('../utils/response');
const dashboardService = require('../services/dashboard.service');

const dashboardController = {
  async show(req, res, next) {
    try {
      const dashboard = await dashboardService.getDashboard(req.user);
      return sendSuccess(res, 'Dashboard summary retrieved successfully.', dashboard);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = dashboardController;
