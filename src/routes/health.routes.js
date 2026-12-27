// Public health-check endpoint (GET /api/v1/health) used by uptime checks, gateway, and deployment verification.
// Keywords: health check, public route, uptime, monitoring
const express = require('express');
const { env } = require('../config/env');
const { sendSuccess } = require('../utils/response');

const router = express.Router();

router.get('/', (_req, res) => {
  return sendSuccess(res, 'Service is healthy.', {
    service: env.appName,
    status: 'ok',
    environment: env.nodeEnv,
    version: '2.0.0',
  });
});

module.exports = router;
