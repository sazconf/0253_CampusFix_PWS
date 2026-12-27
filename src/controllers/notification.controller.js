// Notification controller: returns paginated user notifications with unread_count and marks items read.
// Keywords: notification controller, unread count, mark read, async, next(error)
const { sendSuccess } = require('../utils/response');
const notificationService = require('../services/notification.service');

const notificationController = {
  async index(req, res, next) {
    try {
      const { notifications, unread_count: unreadCount, pagination } = await notificationService.listForUser(
        req.user.id,
        req.query
      );
      return sendSuccess(res, 'Notifications retrieved successfully.', notifications, 200, {
        unread_count: unreadCount,
        pagination,
      });
    } catch (error) {
      return next(error);
    }
  },

  async markRead(req, res, next) {
    try {
      const notification = await notificationService.markAsRead(req.user.id, req.params.id);
      return sendSuccess(res, 'Notification marked as read.', { notification });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = notificationController;
