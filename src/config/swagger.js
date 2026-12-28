// OpenAPI 3.0.3 specification served interactively at /api-docs and raw JSON at /api-docs.json.
// Keywords: swagger, openapi, api docs, bearerauth, request schema, response schema
const { env } = require('./env');

const errorEnvelope = (message) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: false },
    message: { type: 'string', example: message },
    errors: { type: 'object', nullable: true },
    meta: {
      type: 'object',
      properties: { timestamp: { type: 'string', format: 'date-time' } },
    },
  },
});

const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'CampusFix Web Service API',
    version: '2.0.0',
    description:
      'RESTful API backend for CampusFix (UMY Campus Facility Complaint & Maintenance Management System). Built with Node.js, Express, Supabase PostgreSQL, Prisma ORM, bcrypt, JWT + refresh token rotation, RBAC, Multer + Supabase Private Storage, rate limiting, Vercel Edge Middleware Gateway, and a Role-Aware AI Chatbot.',
  },
  servers: [
    { url: '/', description: 'Current host (auto)' },
    { url: env.appUrl, description: 'Configured APP_URL server' },
    { url: 'http://localhost:3000', description: 'Local development server' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      Error401: errorEnvelope('Authentication required.'),
      Error403: errorEnvelope('You do not have permission to access this resource.'),
      Error404: errorEnvelope('Resource not found.'),
      Error409: errorEnvelope('Resource conflict.'),
      Error422: errorEnvelope('Validation failed.'),
      Error429: errorEnvelope('Too many requests. Please try again later.'),
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password', 'password_confirmation'],
        properties: {
          name: { type: 'string', example: 'Ahmad Reporter' },
          email: { type: 'string', format: 'email', example: 'ahmad@umy.ac.id' },
          password: { type: 'string', minLength: 8, example: 'StrongPassword123' },
          password_confirmation: { type: 'string', example: 'StrongPassword123' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@campusfix.local' },
          password: { type: 'string', example: 'StrongPassword123' },
        },
      },
      RefreshRequest: {
        type: 'object',
        required: ['refresh_token'],
        properties: {
          refresh_token: { type: 'string' },
        },
      },
      CreateUserRequest: {
        type: 'object',
        required: ['name', 'email', 'password', 'role'],
        properties: {
          name: { type: 'string', example: 'Sari Technician' },
          email: { type: 'string', format: 'email', example: 'sari@umy.ac.id' },
          password: { type: 'string', minLength: 8, example: 'StrongPassword123' },
          role: { type: 'string', enum: ['REPORTER', 'TECHNICIAN'] },
        },
      },
      UpdateUserRequest: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['REPORTER', 'TECHNICIAN'] },
        },
      },
      UpdateUserStatusRequest: {
        type: 'object',
        required: ['is_active'],
        properties: { is_active: { type: 'boolean' } },
      },
      AssignTechnicianRequest: {
        type: 'object',
        required: ['technician_id'],
        properties: { technician_id: { type: 'integer', example: 3 } },
      },
      UpdateStatusRequest: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['COMPLETED', 'CLOSED'] },
          remark: { type: 'string', example: 'Closed after inspection.' },
        },
      },
      ReworkRequest: {
        type: 'object',
        required: ['remark'],
        properties: {
          remark: { type: 'string', example: 'Please attach clearer photo of fixed fixture.' },
        },
      },
      ChatMessageRequest: {
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string', maxLength: 1000, example: 'Show all my electrical complaints still under review' },
          session_id: { type: 'integer', nullable: true, example: 1 },
        },
      },
    },
  },
  paths: {
    '/api/v1/health': {
      get: {
        tags: ['System'],
        summary: 'Service health check',
        responses: { 200: { description: 'Service is healthy' } },
      },
    },
    '/api/v1/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new Reporter account',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
        responses: {
          201: { description: 'Reporter account created' },
          403: { description: 'Non-REPORTER role rejected', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error403' } } } },
          409: { description: 'Email already exists', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error409' } } } },
          422: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error422' } } } },
          429: { description: 'Rate limit exceeded', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error429' } } } },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login and obtain JWT + refresh token',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: {
          200: { description: 'Authenticated' },
          401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error401' } } } },
          403: { description: 'Account disabled/deleted', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error403' } } } },
          429: { description: 'Rate limit exceeded', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error429' } } } },
        },
      },
    },
    '/api/v1/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token and issue new JWT',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } } } },
        responses: { 200: { description: 'Token rotated' }, 401: { description: 'Invalid or expired token' } },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        security: [{ BearerAuth: [] }],
        summary: 'Revoke current session refresh token',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } } } },
        responses: { 200: { description: 'Logged out' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/api/v1/categories': {
      get: {
        tags: ['Categories'],
        security: [{ BearerAuth: [] }],
        summary: 'List 6 predefined complaint categories',
        responses: { 200: { description: 'Categories retrieved' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/api/v1/users': {
      get: {
        tags: ['Users (Admin)'],
        security: [{ BearerAuth: [] }],
        summary: 'List, search, and filter REPORTER/TECHNICIAN accounts',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['REPORTER', 'TECHNICIAN'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'per_page', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Users list' }, 403: { description: 'Admin only' } },
      },
      post: {
        tags: ['Users (Admin)'],
        security: [{ BearerAuth: [] }],
        summary: 'Create a REPORTER or TECHNICIAN account',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateUserRequest' } } } },
        responses: { 201: { description: 'User created' }, 403: { description: 'ADMIN creation rejected' }, 409: { description: 'Email conflict' } },
      },
    },
    '/api/v1/users/{id}': {
      get: {
        tags: ['Users (Admin)'],
        security: [{ BearerAuth: [] }],
        summary: 'View sanitized user details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'User details' }, 403: { description: 'Forbidden' }, 404: { description: 'Not found' } },
      },
      patch: {
        tags: ['Users (Admin)'],
        security: [{ BearerAuth: [] }],
        summary: 'Update user profile and/or switch role (REPORTER <-> TECHNICIAN)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateUserRequest' } } } },
        responses: { 200: { description: 'User updated' }, 403: { description: 'Forbidden' }, 409: { description: 'Email conflict' } },
      },
      delete: {
        tags: ['Users (Admin)'],
        security: [{ BearerAuth: [] }],
        summary: 'Soft-delete user and revoke all refresh tokens',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'User soft-deleted' }, 403: { description: 'Forbidden' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/users/{id}/status': {
      patch: {
        tags: ['Users (Admin)'],
        security: [{ BearerAuth: [] }],
        summary: 'Disable or reactivate user account (disabling revokes all tokens)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateUserStatusRequest' } } } },
        responses: { 200: { description: 'Status updated' } },
      },
    },
    '/api/v1/complaints': {
      get: {
        tags: ['Complaints'],
        security: [{ BearerAuth: [] }],
        summary: 'List complaints with combined AND filters (REPORTER: own, ADMIN: all)',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['UNDER_REVIEW', 'ASSIGNED_IN_PROGRESS', 'COMPLETED', 'CLOSED'] } },
          { name: 'category_id', in: 'query', schema: { type: 'integer' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'per_page', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Complaints retrieved' } },
      },
      post: {
        tags: ['Complaints'],
        security: [{ BearerAuth: [] }],
        summary: 'Submit complaint (optional JPEG/PNG/WebP photo <= 5 MB)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['category_id', 'title', 'description', 'location'],
                properties: {
                  category_id: { type: 'integer', example: 1 },
                  title: { type: 'string', example: 'Broken classroom light' },
                  description: { type: 'string', example: 'Light flickers continuously.' },
                  location: { type: 'string', example: 'Building A - Room 101' },
                  photo: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Complaint created' }, 422: { description: 'Validation error' } },
      },
    },
    '/api/v1/complaints/{id}': {
      get: {
        tags: ['Complaints'],
        security: [{ BearerAuth: [] }],
        summary: 'View complaint details (role/ownership/assignment scoped)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Complaint details' }, 403: { description: 'Forbidden' }, 404: { description: 'Not found' } },
      },
      patch: {
        tags: ['Complaints'],
        security: [{ BearerAuth: [] }],
        summary: 'Update complaint fields (Admin only; no status history row)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Complaint updated' } },
      },
      delete: {
        tags: ['Complaints'],
        security: [{ BearerAuth: [] }],
        summary: 'Hard-delete complaint and linked Supabase Storage objects (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Complaint deleted' } },
      },
    },
    '/api/v1/complaints/{id}/assign': {
      post: {
        tags: ['Assignments'],
        security: [{ BearerAuth: [] }],
        summary: 'Assign or reassign active Technician (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/AssignTechnicianRequest' } } } },
        responses: { 200: { description: 'Assigned' }, 409: { description: 'Terminal status' }, 422: { description: 'Invalid technician' } },
      },
    },
    '/api/v1/technician/tasks': {
      get: {
        tags: ['Assignments'],
        security: [{ BearerAuth: [] }],
        summary: 'List active tasks assigned to authenticated Technician',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'per_page', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Active tasks retrieved' } },
      },
    },
    '/api/v1/complaints/{id}/completion-report': {
      post: {
        tags: ['Completion Workflow'],
        security: [{ BearerAuth: [] }],
        summary: 'Submit completion report (assigned Technician; mandatory photo + remark)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['remark', 'photo'],
                properties: {
                  remark: { type: 'string', example: 'Replaced damaged light fixture.' },
                  photo: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Report submitted' }, 422: { description: 'Validation error' } },
      },
    },
    '/api/v1/complaints/{id}/completion-reports': {
      get: {
        tags: ['Completion Workflow'],
        security: [{ BearerAuth: [] }],
        summary: 'List chronological completion reports for a complaint',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Completion reports retrieved' } },
      },
    },
    '/api/v1/complaints/{id}/rework': {
      post: {
        tags: ['Completion Workflow'],
        security: [{ BearerAuth: [] }],
        summary: 'Request rework on latest PENDING completion report (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ReworkRequest' } } } },
        responses: { 200: { description: 'Rework requested' } },
      },
    },
    '/api/v1/complaints/{id}/status': {
      patch: {
        tags: ['Completion Workflow'],
        security: [{ BearerAuth: [] }],
        summary: 'Transition complaint to COMPLETED or CLOSED (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateStatusRequest' } } } },
        responses: { 200: { description: 'Status updated' }, 409: { description: 'Terminal status or invalid transition' } },
      },
    },
    '/api/v1/complaints/{id}/history': {
      get: {
        tags: ['Completion Workflow'],
        security: [{ BearerAuth: [] }],
        summary: 'Get immutable complaint status history',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Status history retrieved' } },
      },
    },
    '/api/v1/complaints/{id}/photo': {
      get: {
        tags: ['Private Media'],
        security: [{ BearerAuth: [] }],
        summary: 'Stream private complaint photo (authenticated)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Image bytes' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/completion-reports/{id}/photo': {
      get: {
        tags: ['Private Media'],
        security: [{ BearerAuth: [] }],
        summary: 'Stream private completion report photo (authenticated)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Image bytes' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/notifications': {
      get: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        summary: 'List authenticated user notifications with unread count',
        responses: { 200: { description: 'Notifications retrieved' } },
      },
    },
    '/api/v1/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        security: [{ BearerAuth: [] }],
        summary: 'Idempotently mark owned notification as read',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Marked as read' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/dashboard': {
      get: {
        tags: ['Dashboard'],
        security: [{ BearerAuth: [] }],
        summary: 'Get role-specific DB-aggregated dashboard summary',
        responses: { 200: { description: 'Dashboard summary retrieved' } },
      },
    },
    '/api/v1/chat/messages': {
      post: {
        tags: ['AI Chatbot'],
        security: [{ BearerAuth: [] }],
        summary: 'Send prompt to role-aware AI assistant (search, filter, explain)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ChatMessageRequest' } } } },
        responses: {
          200: { description: 'AI reply with applied filters and matched items' },
          404: { description: 'Chat session not found' },
          422: { description: 'Validation error' },
          429: { description: 'AI rate limit exceeded' },
          502: { description: 'External AI error' },
          503: { description: 'External AI unavailable/timeout' },
        },
      },
    },
    '/api/v1/chat/sessions': {
      get: {
        tags: ['AI Chatbot'],
        security: [{ BearerAuth: [] }],
        summary: 'List authenticated user chat sessions',
        responses: { 200: { description: 'Chat sessions retrieved' } },
      },
    },
    '/api/v1/chat/sessions/{id}': {
      get: {
        tags: ['AI Chatbot'],
        security: [{ BearerAuth: [] }],
        summary: 'Read messages for an owned chat session',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Session retrieved' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['AI Chatbot'],
        security: [{ BearerAuth: [] }],
        summary: 'Delete an owned chat session (cascades messages)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Session deleted' }, 404: { description: 'Not found' } },
      },
    },
  },
};

module.exports = swaggerSpec;
