// Role-Based Access Control (RBAC) middleware factory.
// Usage: authorize('ADMIN') or authorize('REPORTER', 'ADMIN') — MUST run AFTER authenticate middleware.
// Returns 401 if unauthenticated or 403 if the user's DB role is not permitted.
// Keywords: rbac, authorization, roles, 403 forbidden, middleware factory
const AppError = require('../utils/appError');

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(AppError.forbidden('You do not have permission to access this resource.'));
    }
    return next();
  };
}

module.exports = { authorize };
