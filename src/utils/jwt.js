const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { env, validateJwtConfig } = require('../config/env');
const AppError = require('./appError');

function signAccessToken(user) {
  validateJwtConfig();
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      email: user.email,
    },
    env.jwt.secret,
    {
      algorithm: env.jwt.algorithm,
      expiresIn: env.jwt.accessTtlSeconds,
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
    }
  );
}

function verifyAccessToken(token) {
  validateJwtConfig();
  try {
    return jwt.verify(token, env.jwt.secret, {
      algorithms: [env.jwt.algorithm],
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw AppError.unauthorized('Access token has expired.');
    }
    throw AppError.unauthorized('Invalid access token.');
  }
}

function generateOpaqueToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateOpaqueToken,
  hashToken,
};
