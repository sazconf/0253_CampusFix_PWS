// Role-specific dashboard aggregation service: returns strictly scoped metrics for REPORTER, ADMIN, or TECHNICIAN.
// Keywords: dashboard service, aggregation, role scoping, async, await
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
