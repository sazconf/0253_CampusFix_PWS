// Notification repository: user-scoped notification listing, unread count via Promise.all, and idempotent mark-read.
// Keywords: repository, prisma, notifications, unread count, Promise.all, idempotent
const { prisma } = require('../config/database');

const notificationRepository = {
  createMany(records, client = prisma) {
    if (!records || records.length === 0) return Promise.resolve({ count: 0 });
    return client.notification.createMany({ data: records });
  },

  create(data, client = prisma) {
    return client.notification.create({ data });
  },

  async findForUser({ userId, page = 1, perPage = 20 }, client = prisma) {
    const where = { userId };
    const [items, total, unreadCount] = await Promise.all([
      client.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      client.notification.count({ where }),
      client.notification.count({ where: { userId, isRead: false } }),
    ]);
    return { items, total, unreadCount };
  },

  findOwned(id, userId, client = prisma) {
    return client.notification.findFirst({ where: { id, userId } });
  },

  markRead(id, existingReadAt, client = prisma) {
    return client.notification.update({
      where: { id },
      data: {
        isRead: true,
        readAt: existingReadAt || new Date(),
      },
    });
  },
};

module.exports = notificationRepository;
