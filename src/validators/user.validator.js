// Zod schemas for Admin user management: .strict() rejects unexpected mass-assignment fields like isActive/deletedAt.
// Keywords: zod, user validator, strict mode, mass assignment prevention, pagination
const { z } = require('zod');

const listUsersQuerySchema = z.object({
  search: z.string().trim().max(150).optional(),
  keyword: z.string().trim().max(150).optional(),
  role: z.enum(['REPORTER', 'TECHNICIAN']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

const createUserSchema = z
  .object({
    name: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(191),
    password: z.string().min(8).max(128),
    role: z.string().trim().min(1),
  })
  .strict();

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    email: z.string().trim().email().max(191).optional(),
    role: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update (name, email, or role).',
  });

const updateUserStatusSchema = z
  .object({
    is_active: z.boolean({ required_error: 'is_active boolean is required.' }),
  })
  .strict();

module.exports = {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
};
