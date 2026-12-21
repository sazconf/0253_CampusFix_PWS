const { prisma } = require('../config/database');

const chatRepository = {
  createSession({ userId, title }, client = prisma) {
    return client.chatSession.create({
      data: { userId, title: String(title).slice(0, 200) },
    });
  },

  findSessionsByUser(userId, client = prisma) {
    return client.chatSession.findMany({
      where: { userId },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      include: {
        _count: { select: { messages: true } },
      },
    });
  },

  findOwnedSession(sessionId, userId, client = prisma) {
    return client.chatSession.findFirst({
      where: { id: sessionId, userId },
      include: {
        messages: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
  },

  addMessage({ sessionId, sender, content, metadata = null }, client = prisma) {
    return client.chatMessage.create({
      data: { sessionId, sender, content, metadata },
    });
  },

  touchSession(sessionId, client = prisma) {
    return client.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });
  },

  deleteOwnedSession(sessionId, userId, client = prisma) {
    return client.chatSession.deleteMany({
      where: { id: sessionId, userId },
    });
  },
};

module.exports = chatRepository;
