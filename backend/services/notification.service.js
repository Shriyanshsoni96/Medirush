import { Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { pageResult, toSkip } from '../utils/pagination.js';

/**
 * Creates an in-app notification. Accepts an optional session so it can be part
 * of the same transaction as the state change it describes.
 */
export async function notify({ user, type, title, message, order }, session) {
  const [doc] = await Notification.create([{ user, type, title, message, order }], { session });
  return doc;
}

const serialize = (n) => ({
  id: String(n._id),
  type: n.type,
  title: n.title,
  message: n.message,
  orderId: n.order ? String(n.order) : null,
  isRead: n.isRead,
  createdAt: n.createdAt,
});

export async function listNotifications(userId, { unreadOnly, page, limit }) {
  const filter = { user: userId, ...(unreadOnly ? { isRead: false } : {}) };
  const [rows, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(toSkip({ page, limit })).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);
  return pageResult(rows.map(serialize), total, { page, limit });
}

export const unreadCount = async (userId) => ({ count: await Notification.countDocuments({ user: userId, isRead: false }) });

export async function markRead(userId, id) {
  const n = await Notification.findOneAndUpdate({ _id: id, user: userId }, { isRead: true }, { returnDocument: 'after' }).lean();
  if (!n) throw ApiError.notFound('Notification not found');
  return serialize(n);
}

export async function markAllRead(userId) {
  const res = await Notification.updateMany({ user: userId, isRead: false }, { isRead: true });
  return { updated: res.modifiedCount };
}
