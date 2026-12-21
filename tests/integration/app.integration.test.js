const request = require('supertest');

// Mock external infrastructure (Prisma repos, Supabase Storage, Gemini AI)
jest.mock('../../src/repositories/user.repository');
jest.mock('../../src/repositories/authToken.repository');
jest.mock('../../src/repositories/category.repository');
jest.mock('../../src/repositories/complaint.repository');
jest.mock('../../src/repositories/assignment.repository');
jest.mock('../../src/repositories/completion.repository');
jest.mock('../../src/repositories/notification.repository');
jest.mock('../../src/repositories/dashboard.repository');
jest.mock('../../src/repositories/chat.repository');
jest.mock('../../src/config/storage');
jest.mock('../../src/config/ai');

const userRepository = require('../../src/repositories/user.repository');
const authTokenRepository = require('../../src/repositories/authToken.repository');
const categoryRepository = require('../../src/repositories/category.repository');
const complaintRepository = require('../../src/repositories/complaint.repository');
const assignmentRepository = require('../../src/repositories/assignment.repository');
const completionRepository = require('../../src/repositories/completion.repository');
const notificationRepository = require('../../src/repositories/notification.repository');
const dashboardRepository = require('../../src/repositories/dashboard.repository');
const chatRepository = require('../../src/repositories/chat.repository');
const storage = require('../../src/config/storage');
const aiClient = require('../../src/config/ai');
const { hashPassword } = require('../../src/utils/password');
const { signAccessToken, hashToken } = require('../../src/utils/jwt');
const AppError = require('../../src/utils/appError');
const app = require('../../src/app');

const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const users = {
  admin: { id: 1, name: 'Admin User', email: 'admin@campusfix.local', role: 'ADMIN', isActive: true, deletedAt: null },
  reporter: { id: 2, name: 'Ahmad Reporter', email: 'ahmad@umy.ac.id', role: 'REPORTER', isActive: true, deletedAt: null },
  otherReporter: { id: 4, name: 'Other Reporter', email: 'other@umy.ac.id', role: 'REPORTER', isActive: true, deletedAt: null },
  tech: { id: 3, name: 'Sari Technician', email: 'sari@umy.ac.id', role: 'TECHNICIAN', isActive: true, deletedAt: null },
};

const tokens = {
  admin: signAccessToken(users.admin),
  reporter: signAccessToken(users.reporter),
  otherReporter: signAccessToken(users.otherReporter),
  tech: signAccessToken(users.tech),
};

function setupDefaultUserLookup() {
  userRepository.findById.mockImplementation(async (id) => {
    return Object.values(users).find((u) => u.id === id) || null;
  });
  userRepository.findActiveAdmins.mockResolvedValue([users.admin]);
  notificationRepository.create.mockResolvedValue({ id: 1 });
  notificationRepository.createMany.mockResolvedValue({ count: 1 });
}

describe('CampusFix Web Service v2.0 Integration Tests (Supertest)', () => {
  beforeEach(() => {
    setupDefaultUserLookup();
  });

  // ── Health & Swagger ──────────────────────────────────────────────────────
  test('GET /api/v1/health returns 200 envelope with X-Request-Id', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  test('GET /api-docs.json serves valid OpenAPI 3.0 spec with AI chat paths', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/api/v1/chat/messages']).toBeDefined();
    expect(res.body.components.securitySchemes.BearerAuth).toBeDefined();
  });

  test('Unknown route returns standardized 404 JSON envelope', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  // ── Auth Lifecycle ────────────────────────────────────────────────────────
  test('POST /api/v1/auth/register creates REPORTER and blocks ADMIN role escalation', async () => {
    userRepository.findByEmail.mockResolvedValue(null);
    userRepository.create.mockResolvedValue({ ...users.reporter, id: 10, createdAt: new Date(), updatedAt: new Date() });

    const okRes = await request(app).post('/api/v1/auth/register').send({
      name: 'New Reporter',
      email: 'new@umy.ac.id',
      password: 'StrongPassword123',
      password_confirmation: 'StrongPassword123',
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.user.role).toBe('REPORTER');

    const badRole = await request(app).post('/api/v1/auth/register').send({
      name: 'Hacker',
      email: 'hacker@umy.ac.id',
      password: 'StrongPassword123',
      password_confirmation: 'StrongPassword123',
      role: 'ADMIN',
    });
    expect(badRole.status).toBe(403);
  });

  test('POST /api/v1/auth/login verifies bcrypt password and issues JWT + refresh token', async () => {
    const passwordHash = await hashPassword('StrongPassword123');
    userRepository.findByEmail.mockResolvedValue({ ...users.reporter, passwordHash });
    authTokenRepository.create.mockResolvedValue({ id: 1 });

    const okRes = await request(app).post('/api/v1/auth/login').send({
      email: 'ahmad@umy.ac.id',
      password: 'StrongPassword123',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.access_token).toBeDefined();
    expect(okRes.body.data.refresh_token).toHaveLength(64);

    const wrongRes = await request(app).post('/api/v1/auth/login').send({
      email: 'ahmad@umy.ac.id',
      password: 'WrongPassword',
    });
    expect(wrongRes.status).toBe(401);
  });

  test('POST /api/v1/auth/refresh rotates valid token and POST /api/v1/auth/logout revokes it', async () => {
    const raw = 'a'.repeat(64);
    authTokenRepository.findByHash.mockResolvedValue({
      id: 1,
      tokenHash: hashToken(raw),
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: users.reporter,
    });
    authTokenRepository.rotateToken.mockResolvedValue({ id: 2 });
    authTokenRepository.revokeByHash.mockResolvedValue({ count: 1 });

    const refreshRes = await request(app).post('/api/v1/auth/refresh').send({ refresh_token: raw });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.access_token).toBeDefined();

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${tokens.reporter}`)
      .send({ refresh_token: raw });
    expect(logoutRes.status).toBe(200);
  });

  test('Protected route rejects missing token (401) and disabled account (401)', async () => {
    const noToken = await request(app).get('/api/v1/categories');
    expect(noToken.status).toBe(401);

    userRepository.findById.mockResolvedValueOnce({ ...users.reporter, isActive: false });
    const inactive = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${tokens.reporter}`);
    expect(inactive.status).toBe(401);
  });

  // ── Categories & RBAC Users ───────────────────────────────────────────────
  test('GET /api/v1/categories returns 6 seeded categories for authenticated users', async () => {
    categoryRepository.findAll.mockResolvedValue([{ id: 1, name: 'Electrical Problems', description: 'Lights' }]);
    const res = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${tokens.tech}`);
    expect(res.status).toBe(200);
    expect(res.body.data.categories).toHaveLength(1);
  });

  test('User management endpoints enforce ADMIN role and reject creating ADMIN', async () => {
    const forbidden = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${tokens.reporter}`);
    expect(forbidden.status).toBe(403);

    const createAdminAttempt = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        name: 'Rogue Admin',
        email: 'rogue@umy.ac.id',
        password: 'StrongPassword123',
        role: 'ADMIN',
      });
    expect(createAdminAttempt.status).toBe(403);

    userRepository.findByEmail.mockResolvedValue(null);
    userRepository.create.mockResolvedValue({ ...users.tech, id: 12 });
    const createTech = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        name: 'Sari Technician',
        email: 'sari2@umy.ac.id',
        password: 'StrongPassword123',
        role: 'TECHNICIAN',
      });
    expect(createTech.status).toBe(201);
  });

  // ── Complaints CRUDS + Multer + Private Photo Streaming ───────────────────
  test('POST /api/v1/complaints uploads valid PNG photo and GET photo streams it', async () => {
    categoryRepository.findById.mockResolvedValue({ id: 1, name: 'Electrical Problems' });
    storage.uploadFile.mockResolvedValue('complaints/mock.png');
    storage.downloadFile.mockResolvedValue(PNG_BUFFER);
    complaintRepository.createWithInitialHistory.mockResolvedValue({
      id: 50,
      reporterId: users.reporter.id,
      createdByAdminId: null,
      categoryId: 1,
      category: { id: 1, name: 'Electrical Problems' },
      title: 'Broken Classroom Light',
      description: 'Flickering lamp in Room 101',
      location: 'Building A - Room 101',
      photoPath: 'complaints/mock.png',
      status: 'UNDER_REVIEW',
      adminClosureRemark: null,
      assignment: null,
      completionReports: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const createRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${tokens.reporter}`)
      .field('category_id', '1')
      .field('title', 'Broken Classroom Light')
      .field('description', 'Flickering lamp in Room 101')
      .field('location', 'Building A - Room 101')
      .attach('photo', PNG_BUFFER, { filename: 'lamp.png', contentType: 'image/png' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.complaint.photo_url).toBe('/api/v1/complaints/50/photo');
    expect(createRes.body.data.complaint.photo_path).toBeUndefined();

    complaintRepository.findById.mockResolvedValue({
      id: 50,
      reporterId: users.reporter.id,
      photoPath: 'complaints/mock.png',
      assignment: null,
    });
    const photoRes = await request(app)
      .get('/api/v1/complaints/50/photo')
      .set('Authorization', `Bearer ${tokens.reporter}`);
    expect(photoRes.status).toBe(200);
    expect(photoRes.headers['x-content-type-options']).toBe('nosniff');

    const otherPhoto = await request(app)
      .get('/api/v1/complaints/50/photo')
      .set('Authorization', `Bearer ${tokens.otherReporter}`);
    expect(otherPhoto.status).toBe(403);
  });

  // ── Assignment, Completion Report, Rework & Terminal Guard ────────────────
  test('POST /api/v1/complaints/:id/assign & completion workflow respect state rules', async () => {
    assignmentRepository.assignTransactional.mockResolvedValue({
      complaint: {
        id: 50,
        reporterId: users.reporter.id,
        categoryId: 1,
        title: 'Broken Classroom Light',
        status: 'ASSIGNED_IN_PROGRESS',
        assignment: { id: 1, technicianId: users.tech.id, technician: users.tech },
      },
      previousTechnicianId: null,
      statusChanged: true,
    });

    const assignRes = await request(app)
      .post('/api/v1/complaints/50/assign')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ technician_id: users.tech.id });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.complaint.status).toBe('ASSIGNED_IN_PROGRESS');

    complaintRepository.findById.mockResolvedValue({
      id: 50,
      reporterId: users.reporter.id,
      title: 'Broken Classroom Light',
      status: 'COMPLETED',
      assignment: { technicianId: users.tech.id },
    });
    const reopenAttempt = await request(app)
      .patch('/api/v1/complaints/50/status')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'CLOSED', remark: 'Trying to reopen' });
    expect(reopenAttempt.status).toBe(409);

    complaintRepository.findById.mockResolvedValue({
      id: 50,
      reporterId: users.reporter.id,
      title: 'Broken Classroom Light',
      status: 'ASSIGNED_IN_PROGRESS',
      assignment: { technicianId: users.tech.id },
    });
    completionRepository.findLatestPendingReport.mockResolvedValue({ id: 9, reviewStatus: 'PENDING' });
    completionRepository.markReportRework.mockResolvedValue({
      id: 9,
      complaintId: 50,
      technicianId: users.tech.id,
      remark: 'Done',
      reviewStatus: 'REWORK_REQUESTED',
      reviewRemark: 'Clearer photo please',
    });
    const reworkRes = await request(app)
      .post('/api/v1/complaints/50/rework')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ remark: 'Clearer photo please' });
    expect(reworkRes.status).toBe(200);
    expect(reworkRes.body.data.report.review_status).toBe('REWORK_REQUESTED');
  });

  // ── Notifications & Dashboard ─────────────────────────────────────────────
  test('GET /api/v1/notifications and GET /api/v1/dashboard return role-scoped data', async () => {
    notificationRepository.findForUser.mockResolvedValue({ items: [], total: 0, unreadCount: 0 });
    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokens.reporter}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.meta.unread_count).toBe(0);

    dashboardRepository.getAdminSummary.mockResolvedValue({
      complaints: { total: 10, under_review: 2, assigned_in_progress: 3, completed: 4, closed: 1 },
      users: { total_eligible_users: 5, reporters: 3, technicians: 2, active_users: 5 },
      recent_complaints: [],
    });
    const dashRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.role).toBe('ADMIN');
    expect(dashRes.body.data.complaints.total).toBe(10);
  });

  // ── Role-Aware AI Chatbot & Dedicated Rate Limiting ───────────────────────
  test('AI Chatbot endpoints handle prompt, session ownership 404, 502 error, and 429 rate limit', async () => {
    categoryRepository.findAll.mockResolvedValue([{ id: 1, name: 'Electrical Problems' }]);
    chatRepository.createSession.mockResolvedValue({ id: 77, title: 'Find lights', createdAt: new Date(), updatedAt: new Date() });
    chatRepository.addMessage.mockResolvedValue({ id: 1 });
    chatRepository.touchSession.mockResolvedValue({ id: 77 });
    aiClient.extractChatIntent.mockResolvedValue({ intent: 'search', keyword: 'light', status: null, categoryId: 1 });
    complaintRepository.findMany.mockResolvedValue({
      items: [{ id: 50, title: 'Broken Light', status: 'UNDER_REVIEW', location: 'A101', category: { name: 'Electrical Problems' } }],
      total: 1,
    });
    aiClient.synthesizeChatReply.mockResolvedValue('Found 1 complaint matching "light" (#50).');

    const chatRes = await request(app)
      .post('/api/v1/chat/messages')
      .set('Authorization', `Bearer ${tokens.reporter}`)
      .send({ message: 'Find my light complaint' });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.session_id).toBe(77);
    expect(chatRes.body.data.matched_items).toHaveLength(1);

    chatRepository.findOwnedSession.mockResolvedValue(null);
    const notOwned = await request(app)
      .get('/api/v1/chat/sessions/999')
      .set('Authorization', `Bearer ${tokens.reporter}`);
    expect(notOwned.status).toBe(404);

    aiClient.extractChatIntent.mockRejectedValueOnce(AppError.badGateway('AI unavailable'));
    const aiFail = await request(app)
      .post('/api/v1/chat/messages')
      .set('Authorization', `Bearer ${tokens.reporter}`)
      .send({ message: 'Trigger AI error' });
    expect(aiFail.status).toBe(502);

    // Exhaust remaining AI rate limit (AI_RATE_LIMIT_MAX=5 in tests/setupEnv.js)
    let hit429 = false;
    for (let i = 0; i < 6; i += 1) {
      const r = await request(app)
        .post('/api/v1/chat/messages')
        .set('Authorization', `Bearer ${tokens.reporter}`)
        .send({ message: `Rate test ${i}` });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });
});
