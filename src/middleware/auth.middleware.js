// Authentication middleware: verifies Bearer JWT AND confirms active, non-deleted status in PostgreSQL.
// Why async: querying userRepository.findById() hits the database on every protected call so disabled users
// are blocked immediately even before their 15-minute JWT expires.
// Keywords: authentication, middleware, bearer jwt, async, await, req.user, next(error), 401
const AppError = require('../utils/appError');
const { verifyAccessToken } = require('../utils/jwt');
const userRepository = require('../repositories/user.repository');

async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw AppError.unauthorized('Missing or malformed Authorization Bearer token.');
    }

    const token = header.slice(7).trim();
    if (!token) {
      throw AppError.unauthorized('Access token is required.');
    }

    const payload = verifyAccessToken(token);
    const userId = parseInt(payload.sub, 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw AppError.unauthorized('Invalid token subject.');
    }

    const user = await userRepository.findById(userId);
    if (!user || user.deletedAt !== null || !user.isActive) {
      throw AppError.unauthorized('Session is invalid or account is inactive.');
    }

    // Attach verified DB-backed user identity for downstream RBAC middleware and controllers.
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };

    return next();
  } catch (error) {
    // Forward errors to centralized error.middleware.js via next(error).
    return next(error);
  }
}

module.exports = { authenticate };
