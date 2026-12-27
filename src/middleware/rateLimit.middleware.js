// 3-tier Express rate limiting middleware protecting general API, Auth endpoints, and AI quota.
// Keywords: rate limiting, express-rate-limit, 429, brute force, auth limiter, ai limiter
const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');
const { sendError } = require('../utils/response');

function createLimiter({ windowMs, max, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    handler(_req, res) {
      return sendError(res, 429, message);
    },
  });
}

// Tier 1: General API limiter applied across all /api/v1/* endpoints.
const generalLimiter = createLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  message: 'Too many requests from this client. Please try again later.',
});

// Tier 2: Stricter limiter on /auth/register, /auth/login, and /auth/refresh against brute-force attacks.
const authLimiter = createLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.authMax,
  message: 'Too many authentication attempts. Please wait before trying again.',
});

// Tier 3: Per-user 1-minute limiter on /chat/messages to protect external Gemini API quota.
const aiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: env.rateLimit.aiMax,
  message: 'AI assistant rate limit exceeded. Please wait a minute before sending more prompts.',
  keyGenerator: (req) => (req.user ? `user:${req.user.id}` : req.ip),
});

module.exports = { createLimiter, generalLimiter, authLimiter, aiLimiter };
