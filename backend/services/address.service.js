import { business } from '../config/business.js';
import { Address } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransaction } from '../utils/withTransaction.js';
import { serviceablePincodes } from './eligibility.service.js';

/**
 * Address book. Invariant: a customer with at least one address has exactly one default.
 * Every query is scoped by `user`, so customers can never read or change others' addresses
 * (a foreign id simply returns 404).
 */

const serialize = (a, servedPins) => ({
  id: String(a._id),
  label: a.label,
  fullName: a.fullName,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2,
  landmark: a.landmark,
  city: a.city,
  state: a.state,
  pincode: a.pincode,
  isDefault: a.isDefault,
  /** Whether any approved MediRush pharmacy delivers to this pincode. */
  isServiceable: servedPins ? servedPins.has(a.pincode) : undefined,
});

const sortOrder = { isDefault: -1, updatedAt: -1 };

export async function listAddresses(userId) {
  const [rows, pins] = await Promise.all([Address.find({ user: userId }).sort(sortOrder).lean(), serviceablePincodes()]);
  return rows.map((a) => serialize(a, pins));
}

/** Loads an address owned by the user or throws 404. Used by the quote and order services too. */
export async function getOwnedAddress(userId, addressId, { session } = {}) {
  const a = await Address.findOne({ _id: addressId, user: userId }).session(session ?? null).lean();
  if (!a) throw ApiError.notFound('Address not found');
  return a;
}

/** Plain snapshot (no ids/flags) for embedding in orders. */
export const toAddressSnapshot = (a) => ({
  fullName: a.fullName,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2,
  landmark: a.landmark,
  city: a.city,
  state: a.state,
  pincode: a.pincode,
});

async function withServiceable(doc) {
  return serialize(doc, await serviceablePincodes());
}

export async function createAddress(userId, input) {
  const doc = await withTransaction(async (session) => {
    const count = await Address.countDocuments({ user: userId }).session(session);
    if (count >= business.maxAddressesPerCustomer) {
      throw ApiError.conflict(
        `You can save up to ${business.maxAddressesPerCustomer} addresses. Delete one to add another.`,
        'ADDRESS_LIMIT'
      );
    }
    const makeDefault = count === 0 || input.isDefault === true;
    if (makeDefault) await Address.updateMany({ user: userId, isDefault: true }, { isDefault: false }, { session });
    const [created] = await Address.create([{ ...input, user: userId, isDefault: makeDefault }], { session });
    return created.toObject();
  });
  return withServiceable(doc);
}

export async function updateAddress(userId, addressId, input) {
  const doc = await withTransaction(async (session) => {
    const existing = await Address.findOne({ _id: addressId, user: userId }).session(session);
    if (!existing) throw ApiError.notFound('Address not found');

    const { isDefault, ...fields } = input;
    if (isDefault === false && existing.isDefault) {
      throw ApiError.badRequest('Set another address as default instead');
    }
    if (isDefault === true && !existing.isDefault) {
      await Address.updateMany({ user: userId, isDefault: true }, { isDefault: false }, { session });
      existing.isDefault = true;
    }
    existing.set(fields);
    await existing.save({ session });
    return existing.toObject();
  });
  return withServiceable(doc);
}

export async function setDefaultAddress(userId, addressId) {
  return updateAddress(userId, addressId, { isDefault: true });
}

/** Deleting the default promotes the most recently updated remaining address. Past orders keep their snapshot. */
export async function deleteAddress(userId, addressId) {
  await withTransaction(async (session) => {
    const removed = await Address.findOneAndDelete({ _id: addressId, user: userId }, { session });
    if (!removed) throw ApiError.notFound('Address not found');
    if (removed.isDefault) {
      const next = await Address.findOne({ user: userId }).sort({ updatedAt: -1 }).session(session);
      if (next) {
        next.isDefault = true;
        await next.save({ session });
      }
    }
  });
  return { deleted: true };
}
