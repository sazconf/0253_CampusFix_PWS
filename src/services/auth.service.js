// Authentication business logic: public Reporter registration, bcrypt login, atomic refresh rotation, and logout.
// Keywords: auth service, bcrypt, jwt, refresh rotation, sha256, sanitizeUser, async, await, 401, 403, 409
const AppError = require('../utils/appError');
const { env } = require('../config/env');
const { hashPassword, comparePassword } = require('../utils/password');
const { signAccessToken, generateOpaqueToken, hashToken } = require('../utils/jwt');
const userRepository = require('../repositories/user.repository');
const authTokenRepository = require('../repositories/authToken.repository');

// Strips sensitive columns (passwordHash, deletedAt) before returning user data to clients.
// Keywords: dto sanitization, password leak prevention
function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    is_active: user.isActive,
    created_at: user.createdAt,
    updated_at: user.updatedAt,
  };
}

function buildRefreshExpiry() {
  return new Date(Date.now() + env.jwt.refreshTtlSeconds * 1000);
}

const authService = {
  // Async: checks email uniqueness, hashes password via bcrypt, and inserts REPORTER-only account.
  async register({ name, email, password, role }) {
    if (role && String(role).toUpperCase() !== 'REPORTER') {
      throw AppError.forbidden('Public registration is strictly restricted to REPORTER accounts.');
    }

    const normalizedEmail = String(email).toLowerCase();
    const existing = await userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw AppError.conflict('Email address is already registered.');
    }

    const passwordHash = await hashPassword(password);
    const created = await userRepository.create({
      name,
      email: normalizedEmail,
      passwordHash,
      role: 'REPORTER',
      isActive: true,
    });

    return sanitizeUser(created);
  },

  // Async: verifies bcrypt hash, checks active/non-deleted flags, issues 15m JWT + 7d hashed refresh token.
  async login({ email, password }) {
    const user = await userRepository.findByEmail(String(email).toLowerCase());
    if (!user) {
      throw AppError.unauthorized('Invalid email or password.');
    }

    const validPassword = await comparePassword(password, user.passwordHash);
    if (!validPassword) {
      throw AppError.unauthorized('Invalid email or password.');
    }

    if (user.deletedAt !== null || !user.isActive) {
      throw AppError.forbidden('Account is disabled or unavailable.');
    }

    const accessToken = signAccessToken(user);
    const rawRefreshToken = generateOpaqueToken();
    const expiresAt = buildRefreshExpiry();

    await authTokenRepository.create({
      userId: user.id,
      tokenHash: hashToken(rawRefreshToken),
      expiresAt,
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: env.jwt.accessTtlSeconds,
      refresh_token: rawRefreshToken,
      user: sanitizeUser(user),
    };
  },

  // Async: rotates opaque refresh token atomically (revokes old hash & stores new hash in one transaction).
  async refresh({ refresh_token: rawRefreshToken }) {
    const oldHash = hashToken(rawRefreshToken);
    const record = await authTokenRepository.findByHash(oldHash);

    if (!record || record.revokedAt !== null || new Date(record.expiresAt) <= new Date()) {
      throw AppError.unauthorized('Invalid or expired refresh token.');
    }

    const { user } = record;
    if (!user || user.deletedAt !== null || !user.isActive) {
      throw AppError.unauthorized('Account is disabled or unavailable.');
    }

    const newRawRefreshToken = generateOpaqueToken();
    const rotated = await authTokenRepository.rotateToken({
      oldTokenHash: oldHash,
      userId: user.id,
      newTokenHash: hashToken(newRawRefreshToken),
      newExpiresAt: buildRefreshExpiry(),
    });

    if (!rotated) {
      throw AppError.unauthorized('Refresh token has already been used or revoked.');
    }

    return {
      access_token: signAccessToken(user),
      token_type: 'Bearer',
      expires_in: env.jwt.accessTtlSeconds,
      refresh_token: newRawRefreshToken,
      user: sanitizeUser(user),
    };
  },

  async logout({ refresh_token: rawRefreshToken }) {
    await authTokenRepository.revokeByHash(hashToken(rawRefreshToken));
    return { logged_out: true };
  },

  sanitizeUser,
};

module.exports = authService;
