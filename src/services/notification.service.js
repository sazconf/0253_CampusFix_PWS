// Event-driven notification service: creates individual per-recipient records and handles idempotent mark-read.
// Keywords: notification service, notifyActiveAdmins, unread count, idempotent, async, await
const notificationRepository = require('../repositories/notification.repository');
const userRepository = require('../repositories/user.repository');
const AppError = require('../utils/appError');

function serializeNotification(n) {
  return {
    id: n.id,
    user_id: n.userId,
    complaint_id: n.complaintId,
    title: n.title,
    message: n.message,
    is_read: n.isRead,
    read_at: n.readAt,
    created_at: n.createdAt,
  };
}

const notificationService = {
  async notifyActiveAdmins({ complaintId, title, message }) {
    const admins = await userRepository.findActiveAdmins();
    if (!admins || admins.length === 0) return;
    await notificationRepository.createMany(
      admins.map((admin) => ({
        userId: admin.id,
        complaintId,
        title,
        message,
      }))
    );
  },

  async notifyUser({ userId, complaintId, title, message }) {
    if (!userId) return;
    await notificationRepository.create({
      userId,
      complaintId,
      title,
      message,
    });
  },

  async listForUser(userId, { page = 1, per_page: perPage = 20 }) {
    const { items, total, unreadCount } = await notificationRepository.findForUser({
      userId,
      page,
      perPage,
    });
    return {
      notifications: items.map(serializeNotification),
      unread_count: unreadCount,
      pagination: {
        page,
        per_page: perPage,
        total,
        total_pages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  },

  async markAsRead(userId, notificationId) {
    const owned = await notificationRepository.findOwned(notificationId, userId);
    if (!owned) {
      throw AppError.notFound('Notification not found.');
    }
    const updated = await notificationRepository.markRead(owned.id, owned.readAt);
    return serializeNotification(updated);
  },
};

module.exports = notificationService;
