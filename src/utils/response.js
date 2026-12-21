function buildMeta(extra = {}) {
  return {
    timestamp: new Date().toISOString(),
    ...extra,
  };
}

function sendSuccess(res, message, data = null, statusCode = 200, extraMeta = {}) {
  const payload = {
    success: true,
    message,
    data,
    meta: buildMeta(extraMeta),
  };
  return res.status(statusCode).json(payload);
}

function sendCreated(res, message, data = null, extraMeta = {}) {
  return sendSuccess(res, message, data, 201, extraMeta);
}

function sendError(res, statusCode, message, errors = null, extraMeta = {}) {
  const payload = {
    success: false,
    message,
    ...(errors ? { errors } : {}),
    meta: buildMeta(extraMeta),
  };
  return res.status(statusCode).json(payload);
}

function sendBinary(res, buffer, contentType, filename = 'file') {
  const safeName = String(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  res.setHeader('Content-Type', contentType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).send(buffer);
}

module.exports = { sendSuccess, sendCreated, sendError, sendBinary };
