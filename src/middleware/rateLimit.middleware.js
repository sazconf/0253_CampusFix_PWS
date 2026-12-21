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

const generalLimiter = createLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  message: 'Too many requests from this client. Please try again later.',
});

const authLimiter = createLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.authMax,
  message: 'Too many authentication attempts. Please wait before trying again.',
});

const aiLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: env.rateLimit.aiMax,
  message: 'AI assistant rate limit exceeded. Please wait a minute before sending more prompts.',
  keyGenerator: (req) => (req.user ? `user:${req.user.id}` : req.ip),
});

module.exports = { createLimiter, generalLimiter, authLimiter, aiLimiter };
