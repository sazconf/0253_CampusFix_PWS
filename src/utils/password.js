const bcrypt = require('bcryptjs');
const { env } = require('../config/env');

async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), env.bcryptRounds);
}

async function comparePassword(plainPassword, passwordHash) {
  return bcrypt.compare(String(plainPassword), String(passwordHash));
}

module.exports = { hashPassword, comparePassword };
