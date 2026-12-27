// Role-Aware AI Chatbot routes (/api/v1/chat/*): /messages enforces dedicated aiLimiter (20/min per user).
// Keywords: chat routes, ai chatbot, aiLimiter, sessions, rate limit, authenticated
const express = require('express');
const chatController = require('../controllers/chat.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');
const { aiLimiter } = require('../middleware/rateLimit.middleware');
const { validate } = require('../middleware/validate.middleware');
const { chatMessageSchema, idParamSchema } = require('../validators/chat.validator');

const router = express.Router();

router.use(authenticate, authorize('REPORTER', 'ADMIN', 'TECHNICIAN'));

router.post('/messages', aiLimiter, validate(chatMessageSchema), chatController.sendMessage);
router.get('/sessions', chatController.listSessions);
router.get('/sessions/:id', validate(idParamSchema, 'params'), chatController.getSession);
router.delete('/sessions/:id', validate(idParamSchema, 'params'), chatController.deleteSession);

module.exports = router;
