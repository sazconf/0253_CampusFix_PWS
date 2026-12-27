// Operational HTTP error class with factory helpers (400, 401, 403, 404, 409, 422, 429, 500, 502, 503).
// Why: Lets services throw semantic HTTP errors that error.middleware.js converts into consistent JSON envelopes.
// Keywords: appError, custom error, status code, error handling, operational error
class AppError extends Error {
  constructor(statusCode, message, errors = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request.', errors = null) {
    return new AppError(400, message, errors);
  }

  static unauthorized(message = 'Authentication required.') {
    return new AppError(401, message);
  }

  static forbidden(message = 'You do not have permission to perform this action.') {
    return new AppError(403, message);
  }

  static notFound(message = 'Resource not found.') {
    return new AppError(404, message);
  }

  static conflict(message = 'Resource conflict.') {
    return new AppError(409, message);
  }

  static unprocessableEntity(message = 'Validation failed.', errors = null) {
    return new AppError(422, message, errors);
  }

  static tooManyRequests(message = 'Too many requests. Please try again later.') {
    return new AppError(429, message);
  }

  static internal(message = 'Internal server error.') {
    return new AppError(500, message);
  }

  static badGateway(message = 'Upstream service error.') {
    return new AppError(502, message);
  }

  static serviceUnavailable(message = 'Service temporarily unavailable.') {
    return new AppError(503, message);
  }
}

module.exports = AppError;
