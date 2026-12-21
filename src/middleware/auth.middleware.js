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

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { authenticate };
