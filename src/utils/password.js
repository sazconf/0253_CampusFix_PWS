// Password hashing helper using bcryptjs (adaptive salted slow hash).
// Why: async/await is used because bcrypt CPU hashing is asynchronous to avoid blocking the Node event loop.
// Keywords: bcrypt, password hashing, salt rounds, comparePassword, security, async, await
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');

// Hashes a plaintext password with the configured cost factor (BCRYPT_ROUNDS, default 10).
async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), env.bcryptRounds);
}

// Constant-time comparison between plaintext login password and stored bcrypt hash.
async function comparePassword(plainPassword, passwordHash) {
  return bcrypt.compare(String(plainPassword), String(passwordHash));
}

module.exports = { hashPassword, comparePassword };
