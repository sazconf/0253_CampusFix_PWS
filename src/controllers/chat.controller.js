// Role-Aware AI Chatbot controller: handles prompt submission and owned chat session management.
// Keywords: chat controller, ai assistant, chat sessions, async, next(error)
const { sendSuccess } = require('../utils/response');
const chatService = require('../services/chat.service');

const chatController = {
  async sendMessage(req, res, next) {
    try {
      const result = await chatService.handleMessage(req.user, req.body);
      return sendSuccess(res, 'AI assistant response generated.', result);
    } catch (error) {
      return next(error);
    }
  },

  async listSessions(req, res, next) {
    try {
      const sessions = await chatService.listSessions(req.user);
      return sendSuccess(res, 'Chat sessions retrieved successfully.', { sessions });
    } catch (error) {
      return next(error);
    }
  },

  async getSession(req, res, next) {
    try {
      const session = await chatService.getSession(req.user, req.params.id);
      return sendSuccess(res, 'Chat session retrieved successfully.', { session });
    } catch (error) {
      return next(error);
    }
  },

  async deleteSession(req, res, next) {
    try {
      const result = await chatService.deleteSession(req.user, req.params.id);
      return sendSuccess(res, 'Chat session deleted successfully.', result);
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = chatController;
