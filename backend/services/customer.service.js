import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ORDER_STATUS } from '../constants/index.js';
import { Medicine, Order, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { serializeUser } from '../serializers/account.serializer.js';
import { serializeMedicine } from '../serializers/catalog.serializer.js';
import { availabilityByMedicine } from './eligibility.service.js';
import { buildAuthResponse } from './auth.service.js';

export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('Account not found');
  return serializeUser(user);
}

/** Name and phone are editable. Email is the login identifier and is fixed in v1. */
export async function updateProfile(userId, { name, phone }) {
  if (phone) {
    const taken = await User.exists({ phone, _id: { $ne: userId } });
    if (taken) throw ApiError.conflict('This phone number is already in use', 'DUPLICATE', { fields: ['phone'] });
  }
  const update = {};
  if (name !== undefined) update.name = name;
  if (phone !== undefined) update.phone = phone;
  const user = await User.findByIdAndUpdate(userId, update, { returnDocument: 'after', runValidators: true });
  if (!user) throw ApiError.notFound('Account not found');
  return serializeUser(user);
}

/**
 * Changes the password and revokes every existing session (tokenVersion++).
 * Returns a fresh token so the current device stays signed in.
 */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.notFound('Account not found');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw ApiError.badRequest('New password must be different from the current one');
  }
  user.passwordHash = await User.hashPassword(newPassword, env.BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  return buildAuthResponse(user, null);
}

/**
 * "Frequently ordered" / quick reorder: medicines from the customer's delivered
 * orders, ranked by how many orders included them, then recency.
 */
export async function frequentlyOrdered(userId, { limit, pincode }) {
  const rows = await Order.aggregate([
    { $match: { customer: new mongoose.Types.ObjectId(userId), status: ORDER_STATUS.DELIVERED } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.medicine',
        timesOrdered: { $sum: 1 },
        totalQuantity: { $sum: '$items.quantity' },
        lastOrderedAt: { $max: '$createdAt' },
      },
    },
    { $sort: { timesOrdered: -1, lastOrderedAt: -1 } },
    { $limit: limit },
  ]);

  const meds = await Medicine.find({ _id: { $in: rows.map((r) => r._id) }, isActive: true })
    .populate('category', 'name slug')
    .lean();
  const byId = new Map(meds.map((m) => [String(m._id), m]));
  const availability = pincode ? await availabilityByMedicine(meds.map((m) => m._id), pincode) : null;

  return rows
    .filter((r) => byId.has(String(r._id)))
    .map((r) => ({
      medicine: serializeMedicine(byId.get(String(r._id)), availability?.get(String(r._id))),
      timesOrdered: r.timesOrdered,
      totalQuantity: r.totalQuantity,
      lastOrderedAt: r.lastOrderedAt,
    }));
}
