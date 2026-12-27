// Zod schemas for complaints, combined AND filters, assignment, completion reports, rework, and terminal status changes.
// Keywords: zod, complaint validator, status enum, coerce number, filter query, rework
const { z } = require('zod');

const COMPLAINT_STATUSES = ['UNDER_REVIEW', 'ASSIGNED_IN_PROGRESS', 'COMPLETED', 'CLOSED'];

const listComplaintsQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  keyword: z.string().trim().max(200).optional(),
  status: z.enum(COMPLAINT_STATUSES).optional(),
  category_id: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

const createComplaintSchema = z.object({
  category_id: z.coerce.number().int().min(1, 'Valid category_id is required.'),
  title: z.string().trim().min(5, 'Title must be at least 5 characters.').max(200),
  description: z.string().trim().min(5, 'Description must be at least 5 characters.').max(5000),
  location: z.string().trim().min(3, 'Location must be at least 3 characters.').max(200),
});

const updateComplaintSchema = z
  .object({
    category_id: z.coerce.number().int().min(1).optional(),
    title: z.string().trim().min(5).max(200).optional(),
    description: z.string().trim().min(5).max(5000).optional(),
    location: z.string().trim().min(3).max(200).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

const assignTechnicianSchema = z.object({
  technician_id: z.coerce.number().int().min(1, 'Valid technician_id is required.'),
});

const technicianTasksQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  keyword: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});

const submitReportSchema = z.object({
  remark: z.string().trim().min(3, 'Completion remark is required (min 3 characters).').max(2000),
});

const reworkSchema = z.object({
  remark: z.string().trim().min(3, 'Rework remark is mandatory (min 3 characters).').max(2000),
});

const updateStatusSchema = z.object({
  status: z.enum(['COMPLETED', 'CLOSED'], {
    errorMap: () => ({ message: 'Status must be COMPLETED or CLOSED.' }),
  }),
  remark: z.string().trim().max(2000).optional(),
});

module.exports = {
  listComplaintsQuerySchema,
  createComplaintSchema,
  updateComplaintSchema,
  assignTechnicianSchema,
  technicianTasksQuerySchema,
  submitReportSchema,
  reworkSchema,
  updateStatusSchema,
};
