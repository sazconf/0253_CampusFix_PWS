// Admin User Management business logic: enforces ADMIN protection (no API creation/promotion/edit/delete of ADMIN).
// Keywords: user service, admin guard, role switch, soft delete, bulk token revocation, async, await
const AppError = require('../utils/appError');
const { hashPassword } = require('../utils/password');
const userRepository = require('../repositories/user.repository');
const { sanitizeUser } = require('./auth.service');

const MANAGED_ROLES = new Set(['REPORTER', 'TECHNICIAN']);

const userService = {
  async listUsers({ search, keyword, role, page = 1, per_page: perPage = 20 }) {
    const effectiveSearch = search || keyword || undefined;
    const { items, total } = await userRepository.findManagedUsers({
      search: effectiveSearch,
      role,
      page,
      perPage,
    });

    return {
      users: items.map(sanitizeUser),
      pagination: {
        page,
        per_page: perPage,
        total,
        total_pages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  },

  async getUserById(id) {
    const user = await userRepository.findById(id);
    if (!user || user.deletedAt !== null) {
      throw AppError.notFound('User not found.');
    }
    if (user.role === 'ADMIN') {
      throw AppError.forbidden('ADMIN accounts cannot be accessed through normal user management.');
    }
    return sanitizeUser(user);
  },

  async createUser({ name, email, password, role }) {
    const normalizedRole = String(role).toUpperCase();
    if (!MANAGED_ROLES.has(normalizedRole)) {
      throw AppError.forbidden('Cannot create ADMIN accounts via API. Allowed roles: REPORTER, TECHNICIAN.');
    }

    const normalizedEmail = String(email).toLowerCase();
    const existing = await userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw AppError.conflict('Email address is already registered or reserved.');
    }

    const passwordHash = await hashPassword(password);
    const created = await userRepository.create({
      name,
      email: normalizedEmail,
      passwordHash,
      role: normalizedRole,
      isActive: true,
    });

    return sanitizeUser(created);
  },

  async updateUser(id, { name, email, role }) {
    const target = await userRepository.findById(id);
    if (!target || target.deletedAt !== null) {
      throw AppError.notFound('User not found.');
    }
    if (target.role === 'ADMIN') {
      throw AppError.forbidden('ADMIN accounts cannot be modified through normal user management.');
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) {
      const normalizedEmail = String(email).toLowerCase();
      if (normalizedEmail !== target.email) {
        const conflict = await userRepository.findByEmail(normalizedEmail);
        if (conflict) {
          throw AppError.conflict('Email address is already registered or reserved.');
        }
      }
      updateData.email = normalizedEmail;
    }
    if (role !== undefined) {
      const normalizedRole = String(role).toUpperCase();
      if (!MANAGED_ROLES.has(normalizedRole)) {
        throw AppError.forbidden('Cannot promote or assign ADMIN role via API.');
      }
      updateData.role = normalizedRole;
    }

    const updated = await userRepository.updateById(id, updateData);
    return sanitizeUser(updated);
  },

  // Disabling an account atomically revokes all active refresh tokens in auth_tokens.
  async updateStatus(id, isActive) {
    const target = await userRepository.findById(id);
    if (!target) {
      throw AppError.notFound('User not found.');
    }
    if (target.deletedAt !== null) {
      throw AppError.conflict('Cannot change status of a soft-deleted user.');
    }
    if (target.role === 'ADMIN') {
      throw AppError.forbidden('ADMIN accounts cannot be disabled through normal user management.');
    }

    const updated = await userRepository.updateStatusAndMaybeRevoke(id, isActive);
    return sanitizeUser(updated);
  },

  // Soft-deletes (preserves UNIQUE email forever) and revokes all active refresh tokens.
  async deleteUser(id) {
    const target = await userRepository.findById(id);
    if (!target) {
      throw AppError.notFound('User not found.');
    }
    if (target.deletedAt !== null) {
      throw AppError.conflict('User account is already deleted.');
    }
    if (target.role === 'ADMIN') {
      throw AppError.forbidden('ADMIN accounts cannot be deleted through normal user management.');
    }

    const deleted = await userRepository.softDeleteAndRevoke(id);
    return sanitizeUser(deleted);
  },
};

module.exports = userService;
