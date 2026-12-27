// Security middleware: request ID traceability, Helmet HTTP headers, and CORS allowlist enforcement.
// Keywords: middleware, helmet, cors, security headers, x-request-id, cross-origin
const crypto = require('crypto');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('../config/env');
const AppError = require('../utils/appError');

// Propagates incoming X-Request-Id from the Gateway (or generates one) for log correlation.
function requestIdMiddleware(req, res, next) {
  const incoming = req.headers['x-request-id'];
  const requestId = typeof incoming === 'string' && incoming.trim() ? incoming.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

// Sets secure HTTP response headers (nosniff, frameguard, HSTS, etc.); CSP disabled for Swagger UI.
const helmetMiddleware = helmet({
  contentSecurityPolicy: false, // Allows Swagger UI inline assets on /api-docs
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

// Restricts browser cross-origin access to origins listed in CORS_ALLOWED_ORIGINS.
const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(AppError.forbidden('Origin not allowed by CORS policy.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Gateway-Proxy'],
});

module.exports = { requestIdMiddleware, helmetMiddleware, corsMiddleware };
