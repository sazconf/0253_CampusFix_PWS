// Centralized 404 fallback and global Express error-handling middleware (4-arg signature required by Express).
// Why: Converts AppError, JSON syntax errors, and Prisma errors (P2002/P2025/P2003) into clean JSON envelopes
// without leaking stack traces or SQL/schema details in production.
// Keywords: global error handler, 404, 500, prisma errors, P2002, P2025, P2003, sanitized errors
const { env } = require('../config/env');
const AppError = require('../utils/appError');
const logger = require('../utils/logger');
const { sendError } = require('../utils/response');

function notFoundHandler(req, _res, next) {
  next(AppError.notFound(`Endpoint ${req.method} ${req.originalUrl} not found.`));
}

// 4-parameter signature (err, req, res, next) tells Express this is an error-handling middleware.
function errorHandler(err, req, res, _next) {
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
    return sendError(res, 400, 'Malformed JSON request body.');
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(err.message, { requestId: req.requestId, path: req.originalUrl, statusCode: err.statusCode });
    }
    return sendError(res, err.statusCode, err.message, err.errors);
  }

  // Handle known Prisma errors without leaking schema internals
  if (err?.code === 'P2002') {
    return sendError(res, 409, 'A record with this unique value already exists.');
  }
  if (err?.code === 'P2025') {
    return sendError(res, 404, 'Requested record was not found.');
  }
  if (err?.code === 'P2003') {
    return sendError(res, 409, 'Operation blocked by relational constraint.');
  }

  logger.error('Unhandled error', {
    requestId: req.requestId,
    path: req.originalUrl,
    message: err?.message,
    stack: env.isProduction ? undefined : err?.stack,
  });

  const message = env.isProduction ? 'Internal server error.' : err?.message || 'Internal server error.';
  return sendError(res, 500, message);
}

module.exports = { notFoundHandler, errorHandler };
