// JWT access token & opaque refresh token utilities.
// Policy: 15-minute signed JWT + 7-day random opaque refresh token stored ONLY as SHA-256 hash in DB.
// Keywords: jwt, access token, refresh token, sha256, token signing, token verification, crypto
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { env, validateJwtConfig } = require('../config/env');
const AppError = require('./appError');

// Signs a short-lived HS256 JWT containing sub (user ID), role, and email plus iss/aud/exp claims.
// Keywords: jwt sign, claims, issuer, audience, expiry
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

// Verifies signature, algorithm, issuer, audience, and expiry; throws HTTP 401 on any failure.
// Keywords: jwt verify, token expired, invalid token, 401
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

// Generates a cryptographically strong 64-character hex opaque refresh token.
// Keywords: opaque token, randomBytes, refresh token
function generateOpaqueToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Hashes the raw refresh token with SHA-256 so raw tokens are never stored in PostgreSQL.
// Keywords: sha256, hashToken, token storage security
function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateOpaqueToken,
  hashToken,
};
