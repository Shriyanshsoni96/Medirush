/**
 * Rider delivery workflow.
 *
 *   SEARCHING ─accept─► ACCEPTED ─► AT_PHARMACY ─► PICKED_UP ─► IN_TRANSIT ─► ARRIVED ─complete(code)─► DELIVERED
 *                                                                  └──────────┴──fail(reason)──► FAILED ─(pharmacy)─► RETURNED
 *
 * Order status follows: RIDER_ASSIGNED (accept) → PICKED_UP → OUT_FOR_DELIVERY (start) → DELIVERED / DELIVERY_FAILED.
 * Riders only ever see deliveries that are open to them or assigned to them.
 */
import { timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import { business } from '../config/business.js';
import {
  ACCOUNT_STATUS,
  DELIVERY_STATUS as D,
  NOTIFICATION_TYPES,
  ORDER_STATUS as S,
  PAYMENT_METHOD,
  PAYMENT_STATUS as P,
  ROLES,
} from '../constants/index.js';
import { Delivery, Earning, Medicine, Order, Pharmacy, Rider } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertTransition, historyEntry } from '../utils/orderStateMachine.js';
import { pageResult, toSkip } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { serializeRiderDelivery } from '../serializers/delivery.serializer.js';
import { notify } from './notification.service.js';

/** Rider-driven delivery steps → the order status they move the order to (if any). */
const STEP = {
  [D.AT_PHARMACY]: { from: D.ACCEPTED, stamp: 'atPharmacyAt' },
  [D.PICKED_UP]: { from: D.AT_PHARMACY, stamp: 'pickedUpAt', order: [S.RIDER_ASSIGNED, S.PICKED_UP] },
  [D.IN_TRANSIT]: { from: D.PICKED_UP, stamp: 'inTransitAt', order: [S.PICKED_UP, S.OUT_FOR_DELIVERY] },
  [D.ARRIVED]: { from: D.IN_TRANSIT, stamp: 'arrivedAt' },
};

const CUSTOMER_MSG = {
  [D.ACCEPTED]: 'A rider has been assigned and is heading to the pharmacy.',
  [D.PICKED_UP]: 'The rider has picked up your order.',
  [D.IN_TRANSIT]: 'Your order is out for delivery.',
  [D.ARRIVED]: 'Your rider has arrived. Share your 4-digit delivery code to receive the order.',
};

const conflict = (msg = 'This delivery was updated by someone else. Please refresh.') =>
  ApiError.conflict(msg, 'DELIVERY_CHANGED');

async function notifyCustomer(delivery, status, session) {
  await notify(
    {
      user: delivery.customer,
      type: NOTIFICATION_TYPES.DELIVERY_UPDATE,
      title: `Order ${delivery.orderNumber}`,
      message: CUSTOMER_MSG[status],
      order: delivery.order,
    },
    session
  );
}

/** Moves the linked order with a status-guarded write (part of the same transaction). */
async function moveOrder(orderId, from, to, actor, userId, session, extraSet = {}) {
  assertTransition(from, to, actor);
  const res = await Order.updateOne(
    { _id: orderId, status: from },
    { $set: { status: to, ...extraSet }, $push: { statusHistory: historyEntry(to, actor, { userId }) } },
    { session }
  );
  if (res.modifiedCount !== 1) throw conflict('The order changed while updating the delivery');
}

/* ------------------------------ Requests ------------------------------ */

/** Open delivery requests the rider may take. Computed live, so riders who come online later see them. */
export async function listRequests(rider) {
  if (!rider.isOnline) return { available: false, reason: 'Go online to see delivery requests', items: [] };
  if (rider.currentDelivery) return { available: false, reason: 'Finish your active delivery first', items: [] };

  const rows = await Delivery.find({
    status: D.SEARCHING,
    pickupPincode: { $in: rider.servicePincodes },
    rejectedBy: { $ne: rider._id },
  })
    .sort({ createdAt: 1 })
    .limit(30)
    .lean();
  return { available: true, items: rows.map((d) => serializeRiderDelivery(d, { assigned: false })) };
}

/**
 * Atomically claims a delivery for a rider. In ONE transaction:
 *   rider: currentDelivery null → this delivery (one active delivery per rider)
 *   delivery: SEARCHING, rider null → ACCEPTED, rider
 *   order: READY_FOR_PICKUP → RIDER_ASSIGNED
 * Any step failing aborts everything → 409. Also used by admin manual assignment.
 */
export async function claimDelivery(deliveryId, riderId, { actor = ROLES.RIDER, userId, requireOnline = true } = {}) {
  return withTransaction(async (session) => {
    const delivery = await Delivery.findById(deliveryId).session(session).lean();
    if (!delivery) throw ApiError.notFound('Delivery not found');

    const rider = await Rider.findOneAndUpdate(
      {
        _id: riderId,
        currentDelivery: null,
        accountStatus: ACCOUNT_STATUS.APPROVED,
        servicePincodes: delivery.pickupPincode,
        ...(requireOnline ? { isOnline: true } : {}),
      },
      { $set: { currentDelivery: deliveryId } },
      { session, returnDocument: 'after' }
    ).lean();
    if (!rider) {
      throw ApiError.conflict('Rider is not available (offline, busy or outside the pickup area)', 'RIDER_UNAVAILABLE');
    }

    const now = new Date();
    const claimed = await Delivery.findOneAndUpdate(
      { _id: deliveryId, status: D.SEARCHING, rider: null },
      { $set: { status: D.ACCEPTED, rider: riderId, isActive: true, acceptedAt: now } },
      { session, returnDocument: 'after' }
    ).lean();
    if (!claimed) throw ApiError.conflict('This delivery has already been taken', 'DELIVERY_TAKEN');

    await moveOrder(delivery.order, S.READY_FOR_PICKUP, S.RIDER_ASSIGNED, actor, userId, session);
    await notifyCustomer(claimed, D.ACCEPTED, session);
    const pharmacy = await Pharmacy.findById(delivery.pharmacy).select('owner').session(session).lean();
    await notify(
      {
        user: pharmacy.owner,
        type: NOTIFICATION_TYPES.DELIVERY_UPDATE,
        title: `Rider assigned for ${delivery.orderNumber}`,
        message: 'A rider is on the way to collect the parcel.',
        order: delivery.order,
      },
      session
    );
    return claimed;
  });
}

export async function acceptRequest(rider, deliveryId, userId) {
  const d = await claimDelivery(deliveryId, rider._id, { userId });
  return serializeRiderDelivery(d, { assigned: true });
}

/** Rider hides a request from their list; it stays open for everyone else. */
export async function rejectRequest(rider, deliveryId) {
  const res = await Delivery.updateOne(
    { _id: deliveryId, status: D.SEARCHING, pickupPincode: { $in: rider.servicePincodes } },
    { $addToSet: { rejectedBy: rider._id } }
  );
  if (res.matchedCount !== 1) throw ApiError.notFound('Delivery request not found');
  return { rejected: true };
}

/* ---------------------------- Own deliveries ---------------------------- */

async function loadOwn(riderId, deliveryId, session) {
  const d = await Delivery.findOne({ _id: deliveryId, rider: riderId }).session(session ?? null).lean();
  if (!d) throw ApiError.notFound('Delivery not found');
  return d;
}

export async function getActive(rider) {
  if (!rider.currentDelivery) return null;
  const d = await Delivery.findById(rider.currentDelivery).lean();
  return d ? serializeRiderDelivery(d, { assigned: true }) : null;
}

export async function getDelivery(rider, deliveryId) {
  return serializeRiderDelivery(await loadOwn(rider._id, deliveryId), { assigned: true });
}

export async function listHistory(rider, { status, page, limit }) {
  const filter = { rider: rider._id, status: status === 'failed' ? { $in: [D.FAILED, D.RETURNED] } : D.DELIVERED };
  const [rows, total] = await Promise.all([
    Delivery.find(filter).sort({ updatedAt: -1 }).skip(toSkip({ page, limit })).limit(limit).lean(),
    Delivery.countDocuments(filter),
  ]);
  return pageResult(
    rows.map((d) => serializeRiderDelivery(d, { assigned: true })),
    total,
    { page, limit }
  );
}

/** AT_PHARMACY / PICKED_UP / IN_TRANSIT / ARRIVED — strictly in order. */
export async function advance(rider, deliveryId, userId, { status: to }) {
  const step = STEP[to];
  const d = await withTransaction(async (session) => {
    const current = await loadOwn(rider._id, deliveryId, session);
    if (current.status !== step.from) {
      throw new ApiError(422, 'INVALID_STATUS_TRANSITION', `Cannot move delivery from ${current.status} to ${to}`, {
        from: current.status,
        to,
      });
    }
    const updated = await Delivery.findOneAndUpdate(
      { _id: deliveryId, rider: rider._id, status: step.from },
      { $set: { status: to, [step.stamp]: new Date() } },
      { session, returnDocument: 'after' }
    ).lean();
    if (!updated) throw conflict();
    if (step.order) await moveOrder(current.order, step.order[0], step.order[1], ROLES.RIDER, userId, session);
    if (CUSTOMER_MSG[to]) await notifyCustomer(updated, to, session);
    return updated;
  });
  return serializeRiderDelivery(d, { assigned: true });
}

const codesMatch = (a, b) => {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Confirms delivery with the customer's 4-digit code. Wrong attempts are counted
 * (outside the success transaction so they persist); after the limit the delivery is
 * locked until an admin resets it. Success, in ONE transaction: order DELIVERED (+COD paid),
 * delivery DELIVERED, rider freed, ₹ earning recorded, popularity counters updated.
 */
export async function complete(rider, deliveryId, userId, { deliveryCode, rxVerified, cashCollected }) {
  const delivery = await loadOwn(rider._id, deliveryId);
  if (delivery.status !== D.ARRIVED) {
    throw new ApiError(422, 'INVALID_STATUS_TRANSITION', 'Mark "reached the customer" before confirming delivery');
  }
  if (delivery.requiresPrescription && !rxVerified) {
    throw ApiError.validation([{ field: 'rxVerified', message: 'Confirm you have checked the prescription' }]);
  }
  if (delivery.codAmount > 0 && !cashCollected) {
    throw ApiError.validation([{ field: 'cashCollected', message: `Collect ₹${delivery.codAmount} in cash first` }]);
  }

  // Note: '+field' alone keeps all other fields; mixing it with plain names would project only those.
  const order = await Order.findById(delivery.order).select('+deliveryCode').lean();
  if (order.deliveryCodeAttempts >= business.deliveryCodeMaxAttempts) {
    throw new ApiError(423, 'DELIVERY_CODE_LOCKED', 'Too many wrong codes. Contact MediRush support to unlock.');
  }
  if (!codesMatch(deliveryCode, order.deliveryCode)) {
    const after = await Order.findOneAndUpdate(
      { _id: order._id },
      { $inc: { deliveryCodeAttempts: 1 } },
      { returnDocument: 'after' }
    ).lean();
    const left = Math.max(0, business.deliveryCodeMaxAttempts - after.deliveryCodeAttempts);
    throw new ApiError(400, 'WRONG_DELIVERY_CODE', `Incorrect delivery code. ${left} attempt(s) left.`, { attemptsLeft: left });
  }

  const done = await withTransaction(async (session) => {
    const now = new Date();
    const updated = await Delivery.findOneAndUpdate(
      { _id: deliveryId, rider: rider._id, status: D.ARRIVED },
      { $set: { status: D.DELIVERED, isActive: false, deliveredAt: now, rxVerified: Boolean(rxVerified), cashCollected: Boolean(cashCollected) } },
      { session, returnDocument: 'after' }
    ).lean();
    if (!updated) throw conflict();

    const paySet =
      order.payment.method === PAYMENT_METHOD.COD ? { 'payment.status': P.PAID, 'payment.paidAt': now } : {};
    await moveOrder(order._id, S.OUT_FOR_DELIVERY, S.DELIVERED, ROLES.RIDER, userId, session, { deliveredAt: now, ...paySet });

    await Earning.create(
      [{ rider: rider._id, delivery: deliveryId, order: order._id, orderNumber: order.orderNumber, amount: updated.riderFee }],
      { session }
    );
    await Rider.updateOne({ _id: rider._id, currentDelivery: deliveryId }, { $set: { currentDelivery: null }, $inc: { totalDeliveries: 1 } }, { session });
    await Medicine.bulkWrite(
      order.items.map((i) => ({ updateOne: { filter: { _id: i.medicine }, update: { $inc: { orderCount: i.quantity } } } })),
      { session }
    );
    await notify(
      {
        user: order.customer,
        type: NOTIFICATION_TYPES.ORDER_UPDATE,
        title: `Order ${order.orderNumber} delivered`,
        message: 'Your order has been delivered. Tell us how it went!',
        order: order._id,
      },
      session
    );
    return updated;
  });
  return serializeRiderDelivery(done, { assigned: true });
}

/** Delivery could not be completed. No earning; rider freed; pharmacy must confirm the return. */
export async function fail(rider, deliveryId, userId, { reason, note }) {
  const d = await withTransaction(async (session) => {
    const current = await loadOwn(rider._id, deliveryId, session);
    if (![D.IN_TRANSIT, D.ARRIVED].includes(current.status)) {
      throw new ApiError(422, 'INVALID_STATUS_TRANSITION', 'Only a delivery in progress can be marked as failed');
    }
    const updated = await Delivery.findOneAndUpdate(
      { _id: deliveryId, rider: rider._id, status: current.status },
      { $set: { status: D.FAILED, isActive: false, failedAt: new Date(), failureReason: reason, failureNote: note } },
      { session, returnDocument: 'after' }
    ).lean();
    if (!updated) throw conflict();
    await moveOrder(current.order, S.OUT_FOR_DELIVERY, S.DELIVERY_FAILED, ROLES.RIDER, userId, session);
    await Rider.updateOne({ _id: rider._id, currentDelivery: deliveryId }, { $set: { currentDelivery: null } }, { session });

    const pharmacy = await Pharmacy.findById(current.pharmacy).select('owner').session(session).lean();
    await notify(
      {
        user: pharmacy.owner,
        type: NOTIFICATION_TYPES.DELIVERY_UPDATE,
        title: `Delivery failed: ${current.orderNumber}`,
        message: 'The rider will bring the parcel back. Confirm the return once received.',
        order: current.order,
      },
      session
    );
    await notify(
      {
        user: current.customer,
        type: NOTIFICATION_TYPES.ORDER_UPDATE,
        title: `Order ${current.orderNumber} could not be delivered`,
        message: 'Your order could not be delivered. Any online payment will be refunded once the parcel is returned.',
        order: current.order,
      },
      session
    );
    return updated;
  });
  return serializeRiderDelivery(d, { assigned: true });
}

/* ------------------------------ Earnings ------------------------------ */

export async function earningsSummary(rider) {
  const startOfDayIst = () => {
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 3600_000);
    ist.setUTCHours(0, 0, 0, 0);
    return new Date(ist.getTime() - 5.5 * 3600_000);
  };
  const today = startOfDayIst();
  const weekAgo = new Date(today.getTime() - 6 * 86_400_000);
  const id = new mongoose.Types.ObjectId(String(rider._id));

  const [agg] = await Earning.aggregate([
    { $match: { rider: id } },
    {
      $group: {
        _id: null,
        total: { $sum: '$amount' },
        count: { $sum: 1 },
        today: { $sum: { $cond: [{ $gte: ['$createdAt', today] }, '$amount', 0] } },
        todayCount: { $sum: { $cond: [{ $gte: ['$createdAt', today] }, 1, 0] } },
        last7Days: { $sum: { $cond: [{ $gte: ['$createdAt', weekAgo] }, '$amount', 0] } },
      },
    },
  ]);
  const recent = await Earning.find({ rider: id }).sort({ createdAt: -1 }).limit(10).lean();
  const failed = await Delivery.countDocuments({ rider: id, status: { $in: [D.FAILED, D.RETURNED] } });

  return {
    currency: business.currency,
    perDelivery: business.riderEarningPerDelivery,
    totalEarnings: agg?.total ?? 0,
    completedDeliveries: agg?.count ?? 0,
    failedDeliveries: failed,
    today: { earnings: agg?.today ?? 0, deliveries: agg?.todayCount ?? 0 },
    last7Days: agg?.last7Days ?? 0,
    recent: recent.map((e) => ({ orderNumber: e.orderNumber, amount: e.amount, at: e.createdAt })),
  };
}
