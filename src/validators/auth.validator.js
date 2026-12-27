// Zod schemas for auth payloads: enforces email format, min 8-char password, confirmation match, and refresh token length.
// Keywords: zod, auth validator, register schema, login schema, password confirmation, refresh token
const { z } = require('zod');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(150),
    email: z.string().trim().email('Valid email is required.').max(191),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    password_confirmation: z.string().min(1, 'Password confirmation is required.'),
    role: z.string().optional(),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Password confirmation does not match.',
    path: ['password_confirmation'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const refreshSchema = z.object({
  refresh_token: z.string().trim().min(16, 'Valid refresh_token is required.'),
});

const logoutSchema = z.object({
  refresh_token: z.string().trim().min(16, 'Valid refresh_token is required.'),
});

module.exports = { registerSchema, loginSchema, refreshSchema, logoutSchema };
