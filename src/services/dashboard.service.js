const dashboardRepository = require('../repositories/dashboard.repository');

const dashboardService = {
  async getDashboard(authUser) {
    if (authUser.role === 'REPORTER') {
      const summary = await dashboardRepository.getReporterSummary(authUser.id);
      return { role: 'REPORTER', ...summary };
    }
    if (authUser.role === 'ADMIN') {
      const summary = await dashboardRepository.getAdminSummary();
      return { role: 'ADMIN', ...summary };
    }
    const summary = await dashboardRepository.getTechnicianSummary(authUser.id);
    return { role: 'TECHNICIAN', ...summary };
  },
};

module.exports = dashboardService;
