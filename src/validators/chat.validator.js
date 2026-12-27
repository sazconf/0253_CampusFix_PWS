// Zod schemas for AI chat prompts (1-1000 chars cap), positive integer :id params, and pagination queries.
// Keywords: zod, chat validator, idParamSchema, pagination, message length limit
const { z } = require('zod');

const chatMessageSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(1000, 'Message must not exceed 1000 characters.'),
  session_id: z.coerce.number().int().min(1).optional().nullable(),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().min(1, 'ID must be a positive integer.'),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { chatMessageSchema, idParamSchema, paginationQuerySchema };
