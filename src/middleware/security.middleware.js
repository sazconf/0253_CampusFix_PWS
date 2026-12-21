const crypto = require('crypto');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('../config/env');
const AppError = require('../utils/appError');

function requestIdMiddleware(req, res, next) {
  const incoming = req.headers['x-request-id'];
  const requestId = typeof incoming === 'string' && incoming.trim() ? incoming.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

const helmetMiddleware = helmet({
  contentSecurityPolicy: false, // Allows Swagger UI inline assets on /api-docs
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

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
