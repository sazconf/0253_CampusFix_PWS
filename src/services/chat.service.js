// Role-Aware AI Chatbot orchestration service (Gemini two-stage pipeline).
// Keywords: ai service, chatService, prompt safety, no raw sql, rbac scoping, session ownership, 404, 502, async, await
const AppError = require('../utils/appError');
const aiClient = require('../config/ai');
const categoryRepository = require('../repositories/category.repository');
const chatRepository = require('../repositories/chat.repository');
const complaintService = require('./complaint.service');
const assignmentService = require('./assignment.service');
const dashboardService = require('./dashboard.service');
const userService = require('./user.service');

function serializeSession(session) {
  return {
    id: session.id,
    title: session.title,
    message_count: session._count?.messages ?? session.messages?.length ?? 0,
    created_at: session.createdAt,
    updated_at: session.updatedAt,
    ...(session.messages
      ? {
          messages: session.messages.map((m) => ({
            id: m.id,
            sender: m.sender,
            content: m.content,
            metadata: m.metadata,
            created_at: m.createdAt,
          })),
        }
      : {}),
  };
}

/**
 * Role-Aware AI Assistant Service.
 * Safety design:
 *  - LLM only extracts structured intent JSON (NEVER raw SQL).
 *  - Every DB query is executed through existing RBAC-scoped services.
 *  - Session ownership is strictly enforced per authUser.id.
 */
const chatService = {
  async handleMessage(authUser, { message, session_id: sessionId }) {
    let session;
    let recentHistory = [];

    if (sessionId) {
      session = await chatRepository.findOwnedSession(sessionId, authUser.id);
      if (!session) {
        throw AppError.notFound('Chat session not found.');
      }
      recentHistory = session.messages || [];
    } else {
      session = await chatRepository.createSession({
        userId: authUser.id,
        title: message.trim().slice(0, 80),
      });
    }

    await chatRepository.addMessage({
      sessionId: session.id,
      sender: 'USER',
      content: message,
    });

    const categories = await categoryRepository.findAll();
    const extracted = await aiClient.extractChatIntent(message, authUser.role, categories);

    const filtersApplied = {
      intent: extracted.intent,
      keyword: extracted.keyword || null,
      status: extracted.status || null,
      category_id: extracted.categoryId || null,
      complaint_id: extracted.complaintId || null,
    };

    const authorizedContext = {
      role: authUser.role,
      filters_applied: filtersApplied,
      matched_items: [],
    };

    if (authUser.role === 'REPORTER') {
      if (extracted.complaintId) {
        try {
          const single = await complaintService.getComplaintById(authUser, extracted.complaintId);
          authorizedContext.matched_items = [single];
        } catch {
          authorizedContext.matched_items = [];
        }
      } else {
        const result = await complaintService.listComplaints(authUser, {
          search: extracted.keyword || undefined,
          status: extracted.status || undefined,
          category_id: extracted.categoryId || undefined,
          page: 1,
          per_page: 10,
        });
        authorizedContext.matched_items = result.complaints;
      }

      if (extracted.intent === 'summary') {
        authorizedContext.summary = await dashboardService.getDashboard(authUser);
      }
    } else if (authUser.role === 'TECHNICIAN') {
      if (extracted.complaintId) {
        try {
          const single = await complaintService.getComplaintById(authUser, extracted.complaintId);
          authorizedContext.matched_items = [single];
        } catch {
          authorizedContext.matched_items = [];
        }
      } else {
        const result = await assignmentService.listTechnicianTasks(authUser.id, {
          search: extracted.keyword || undefined,
          page: 1,
          per_page: 10,
        });
        authorizedContext.matched_items = result.tasks;
      }

      if (extracted.intent === 'summary') {
        authorizedContext.summary = await dashboardService.getDashboard(authUser);
      }
    } else {
      // ADMIN: full system visibility (excluding raw passwords & tokens)
      if (extracted.complaintId) {
        try {
          const single = await complaintService.getComplaintById(authUser, extracted.complaintId);
          authorizedContext.matched_items = [single];
        } catch {
          authorizedContext.matched_items = [];
        }
      } else {
        const result = await complaintService.listComplaints(authUser, {
          search: extracted.keyword || undefined,
          status: extracted.status || undefined,
          category_id: extracted.categoryId || undefined,
          page: 1,
          per_page: 10,
        });
        authorizedContext.matched_items = result.complaints;
      }

      if (extracted.intent === 'summary') {
        authorizedContext.summary = await dashboardService.getDashboard(authUser);
      }

      if (extracted.includeUsers) {
        const usersResult = await userService.listUsers({
          search: extracted.keyword || undefined,
          page: 1,
          per_page: 10,
        });
        authorizedContext.users = usersResult.users;
      }
    }

    const reply = await aiClient.synthesizeChatReply(message, authUser.role, authorizedContext, recentHistory);
    const matchedIds = authorizedContext.matched_items.map((item) => item.id);

    await chatRepository.addMessage({
      sessionId: session.id,
      sender: 'ASSISTANT',
      content: reply,
      metadata: {
        filters_applied: filtersApplied,
        matched_ids: matchedIds,
      },
    });
    await chatRepository.touchSession(session.id);

    return {
      session_id: session.id,
      reply,
      filters_applied: filtersApplied,
      matched_items: authorizedContext.matched_items.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
        location: item.location,
        category: item.category?.name || null,
      })),
    };
  },

  async listSessions(authUser) {
    const sessions = await chatRepository.findSessionsByUser(authUser.id);
    return sessions.map(serializeSession);
  },

  async getSession(authUser, sessionId) {
    const session = await chatRepository.findOwnedSession(sessionId, authUser.id);
    if (!session) {
      throw AppError.notFound('Chat session not found.');
    }
    return serializeSession(session);
  },

  async deleteSession(authUser, sessionId) {
    const result = await chatRepository.deleteOwnedSession(sessionId, authUser.id);
    if (result.count === 0) {
      throw AppError.notFound('Chat session not found.');
    }
    return { deleted_session_id: sessionId };
  },
};

module.exports = chatService;
