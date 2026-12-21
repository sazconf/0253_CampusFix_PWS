jest.mock('../../src/config/ai');
jest.mock('../../src/repositories/category.repository');
jest.mock('../../src/repositories/chat.repository');
jest.mock('../../src/services/complaint.service');
jest.mock('../../src/services/assignment.service');
jest.mock('../../src/services/dashboard.service');
jest.mock('../../src/services/user.service');

const aiClient = require('../../src/config/ai');
const categoryRepository = require('../../src/repositories/category.repository');
const chatRepository = require('../../src/repositories/chat.repository');
const complaintService = require('../../src/services/complaint.service');
const assignmentService = require('../../src/services/assignment.service');
const dashboardService = require('../../src/services/dashboard.service');
const userService = require('../../src/services/user.service');
const chatService = require('../../src/services/chat.service');
const AppError = require('../../src/utils/appError');

describe('ChatService role-aware safety (unit)', () => {
  beforeEach(() => {
    categoryRepository.findAll.mockResolvedValue([{ id: 1, name: 'Electrical Problems' }]);
    chatRepository.createSession.mockResolvedValue({ id: 10, title: 'Query', messages: [] });
    chatRepository.addMessage.mockResolvedValue({ id: 1 });
    chatRepository.touchSession.mockResolvedValue({ id: 10 });
  });

  test('REPORTER queries strictly own complaints and never calls userService', async () => {
    aiClient.extractChatIntent.mockResolvedValue({
      intent: 'filter',
      keyword: 'light',
      status: 'UNDER_REVIEW',
      categoryId: 1,
      complaintId: null,
      includeUsers: true, // Even if hallucinated, REPORTER must not access users
    });
    complaintService.listComplaints.mockResolvedValue({
      complaints: [{ id: 5, title: 'Broken Light', status: 'UNDER_REVIEW', location: 'A101', category: { name: 'Electrical Problems' } }],
    });
    aiClient.synthesizeChatReply.mockResolvedValue('You have 1 electrical complaint under review (#5).');

    const reporter = { id: 2, role: 'REPORTER' };
    const result = await chatService.handleMessage(reporter, { message: 'Show my electrical complaints' });

    expect(complaintService.listComplaints).toHaveBeenCalledWith(reporter, expect.objectContaining({ status: 'UNDER_REVIEW', category_id: 1 }));
    expect(userService.listUsers).not.toHaveBeenCalled();
    expect(result.matched_items).toHaveLength(1);
    expect(result.session_id).toBe(10);
  });

  test('TECHNICIAN queries strictly assigned active tasks', async () => {
    aiClient.extractChatIntent.mockResolvedValue({ intent: 'search', keyword: 'leak' });
    assignmentService.listTechnicianTasks.mockResolvedValue({
      tasks: [{ id: 8, title: 'Water leak', status: 'ASSIGNED_IN_PROGRESS', location: 'B202', category: { name: 'Plumbing & Water' } }],
    });
    aiClient.synthesizeChatReply.mockResolvedValue('You have 1 assigned task (#8).');

    const tech = { id: 3, role: 'TECHNICIAN' };
    const result = await chatService.handleMessage(tech, { message: 'Any leak tasks assigned to me?' });

    expect(assignmentService.listTechnicianTasks).toHaveBeenCalledWith(3, expect.objectContaining({ search: 'leak' }));
    expect(complaintService.listComplaints).not.toHaveBeenCalled();
    expect(result.matched_items[0].id).toBe(8);
  });

  test('ADMIN can request summary and user listing via chatbot', async () => {
    aiClient.extractChatIntent.mockResolvedValue({ intent: 'summary', includeUsers: true });
    complaintService.listComplaints.mockResolvedValue({ complaints: [] });
    dashboardService.getDashboard.mockResolvedValue({ role: 'ADMIN', complaints: { total: 4 } });
    userService.listUsers.mockResolvedValue({ users: [{ id: 2, name: 'Ahmad', role: 'REPORTER' }] });
    aiClient.synthesizeChatReply.mockResolvedValue('There are 4 complaints and 1 reporter.');

    const admin = { id: 1, role: 'ADMIN' };
    await chatService.handleMessage(admin, { message: 'Summarize complaints and list users' });

    expect(dashboardService.getDashboard).toHaveBeenCalledWith(admin);
    expect(userService.listUsers).toHaveBeenCalled();
  });

  test('returns 404 when accessing another user chat session', async () => {
    chatRepository.findOwnedSession.mockResolvedValue(null);
    await expect(chatService.getSession({ id: 2, role: 'REPORTER' }, 999)).rejects.toMatchObject({ statusCode: 404 });
    await expect(chatService.handleMessage({ id: 2, role: 'REPORTER' }, { message: 'hi', session_id: 999 })).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  test('propagates external LLM 502 error cleanly', async () => {
    aiClient.extractChatIntent.mockRejectedValue(AppError.badGateway('External AI service returned an error.'));
    await expect(chatService.handleMessage({ id: 2, role: 'REPORTER' }, { message: 'hello' })).rejects.toMatchObject({
      statusCode: 502,
    });
  });
});
