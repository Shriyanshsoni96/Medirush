/**
 * Sequential pharmacy dispatch.
 *
 *   PLACED ──startDispatch──► PHARMACY_NOTIFIED (offer to #1, 7 min)
 *     reject / expire / pharmacy goes offline / stock changed ──► offer to #2 ... #N
 *     queue exhausted ──► CANCELLED (NO_PHARMACY_AVAILABLE), payment VOIDED, customer notified
 *     accept ──► PHARMACY_ACCEPTED (stock deducted + payment captured, one transaction)
 *
 * Concurrency model: every operation runs in a MongoDB transaction and every write is
 * guarded by the state it expects ({ status, 'dispatch.offerSeq' }). If two actors race
 * (accept vs. expiry job, accept vs. customer cancel, two job runs), exactly one write
 * matches; the loser gets a 409 or becomes a no-op.
 */
import { business } from '../config/business.js';
import { NOTIFICATION_TYPES, OFFER_OUTCOME, ORDER_STATUS as S, PAYMENT_STATUS as P, ROLES } from '../constants/index.js';
import { CANCEL_REASON } from '../constants/statusLabels.js';
import { Inventory, Order, Pharmacy } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertTransition, historyEntry, SYSTEM } from '../utils/orderStateMachine.js';
import { withTransaction } from '../utils/withTransaction.js';
import { findFulfillingPharmacies } from './eligibility.service.js';
import { notify } from './notification.service.js';
import { cancelOrderTx } from './orderLifecycle.service.js';

const ACTIVE_WORK = [S.PHARMACY_ACCEPTED, S.PREPARING, S.PACKED, S.READY_FOR_PICKUP];

const minutes = (n) => n * 60_000;
const itemsForCheck = (order) => order.items.map((i) => ({ medicineId: String(i.medicine), quantity: i.quantity }));

/**
 * Orders candidate pharmacies: least busy first, then best rated, then the one
 * that was offered an order least recently (spreads work fairly).
 */
export async function rankPharmacies(pharmacies, session) {
  if (pharmacies.length <= 1) return pharmacies.map((p) => p._id);
  const load = await Order.aggregate([
    { $match: { pharmacy: { $in: pharmacies.map((p) => p._id) }, status: { $in: ACTIVE_WORK } } },
    { $group: { _id: '$pharmacy', n: { $sum: 1 } } },
  ]).session(session ?? null);
  const loadById = new Map(load.map((l) => [String(l._id), l.n]));

  return [...pharmacies]
    .sort(
      (a, b) =>
        (loadById.get(String(a._id)) ?? 0) - (loadById.get(String(b._id)) ?? 0) ||
        (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) ||
        (a.lastOfferedAt?.getTime?.() ?? 0) - (b.lastOfferedAt?.getTime?.() ?? 0)
    )
    .map((p) => p._id);
}

/**
 * Moves the order to the next eligible pharmacy in its queue, skipping any that are
 * no longer eligible (offline, suspended, stock gone). Cancels when the queue runs out.
 * Must be called inside a transaction on an order that has no open offer.
 */
async function offerNext(orderId, session) {
  const order = await Order.findById(orderId).session(session).lean();
  if (order.status !== S.PHARMACY_NOTIFIED || order.dispatch.currentOffer?.pharmacy) return order;

  const tried = new Set(order.dispatch.attempts.map((a) => String(a.pharmacy)));
  const remaining = order.dispatch.queue.filter((id) => !tried.has(String(id)));
  const budget = business.maxPharmacyAttempts - order.dispatch.attempts.filter((a) => a.outcome !== OFFER_OUTCOME.SKIPPED).length;

  // Re-check eligibility + full stock right now, for everyone still in the queue.
  const { pharmacies: ableNow } = await findFulfillingPharmacies(itemsForCheck(order), order.deliveryPincode, { session });
  const ableById = new Map(ableNow.map((p) => [String(p._id), p]));

  const skipped = [];
  let next = null;
  if (budget > 0) {
    for (const id of remaining) {
      const p = ableById.get(String(id));
      if (p) {
        next = p;
        break;
      }
      skipped.push({ pharmacy: id, offeredAt: new Date(), respondedAt: new Date(), outcome: OFFER_OUTCOME.SKIPPED });
    }
  }

  if (!next) {
    if (skipped.length) {
      await Order.updateOne({ _id: orderId }, { $push: { 'dispatch.attempts': { $each: skipped } } }, { session });
    }
    const fresh = await Order.findById(orderId).session(session).lean();
    await cancelOrderTx(fresh, { actor: SYSTEM, reason: CANCEL_REASON.NO_PHARMACY_AVAILABLE }, session);
    return Order.findById(orderId).session(session).lean();
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + minutes(business.pharmacyOfferTtlMin));
  const res = await Order.updateOne(
    { _id: orderId, status: S.PHARMACY_NOTIFIED, 'dispatch.offerSeq': order.dispatch.offerSeq },
    {
      $set: { 'dispatch.currentOffer': { pharmacy: next._id, offeredAt: now, expiresAt } },
      $inc: { 'dispatch.offerSeq': 1 },
      $push: { 'dispatch.attempts': { $each: [...skipped, { pharmacy: next._id, offeredAt: now }] } },
    },
    { session }
  );
  if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed during dispatch', 'ORDER_CHANGED');

  await Pharmacy.updateOne({ _id: next._id }, { lastOfferedAt: now }, { session });
  await notify(
    {
      user: next.owner,
      type: NOTIFICATION_TYPES.NEW_OFFER,
      title: `New order ${order.orderNumber}`,
      message: `${order.items.length} item(s), ₹${order.pricing.grandTotal}. Accept within ${business.pharmacyOfferTtlMin} minutes.`,
      order: orderId,
    },
    session
  );
  return Order.findById(orderId).session(session).lean();
}

/**
 * PLACED → PHARMACY_NOTIFIED and first offer. `candidates` are pharmacies that could
 * fulfil the whole cart (from the billing quote or a fresh check).
 */
export async function startDispatch(orderId, candidates, session) {
  const order = await Order.findById(orderId).session(session).lean();
  if (order.status !== S.PLACED) throw ApiError.invalidTransition(order.status, S.PHARMACY_NOTIFIED);

  if (candidates.length === 0) {
    await cancelOrderTx(order, { actor: SYSTEM, reason: CANCEL_REASON.NO_PHARMACY_AVAILABLE }, session);
    return Order.findById(orderId).session(session).lean();
  }

  assertTransition(S.PLACED, S.PHARMACY_NOTIFIED, SYSTEM);
  const queue = await rankPharmacies(candidates, session);
  const res = await Order.updateOne(
    { _id: orderId, status: S.PLACED },
    {
      $set: { status: S.PHARMACY_NOTIFIED, 'dispatch.queue': queue },
      $push: { statusHistory: historyEntry(S.PHARMACY_NOTIFIED, SYSTEM) },
    },
    { session }
  );
  if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed during dispatch', 'ORDER_CHANGED');
  return offerNext(orderId, session);
}

/** Closes the open offer with an outcome. Returns false if it was already closed/changed. */
async function closeOffer(order, outcome, session) {
  const idx = order.dispatch.attempts.length - 1;
  const res = await Order.updateOne(
    {
      _id: order._id,
      status: S.PHARMACY_NOTIFIED,
      'dispatch.offerSeq': order.dispatch.offerSeq,
      'dispatch.currentOffer.pharmacy': order.dispatch.currentOffer.pharmacy,
    },
    {
      $set: { [`dispatch.attempts.${idx}.outcome`]: outcome, [`dispatch.attempts.${idx}.respondedAt`]: new Date() },
      $unset: { 'dispatch.currentOffer': 1 },
    },
    { session }
  );
  return res.modifiedCount === 1;
}

/** Loads an order whose open offer belongs to `pharmacyId`, inside `session`, or null. */
const findOpenOffer = (orderId, pharmacyId, session, { requireUnexpired = true } = {}) =>
  Order.findOne({
    _id: orderId,
    status: S.PHARMACY_NOTIFIED,
    'dispatch.currentOffer.pharmacy': pharmacyId,
    ...(requireUnexpired ? { 'dispatch.currentOffer.expiresAt': { $gt: new Date() } } : {}),
  })
    .session(session)
    .lean();

/** Closes the current offer (if it is still the one we saw) and moves on to the next pharmacy. */
async function passOn(orderId, pharmacyId, outcome, { requireUnexpired }) {
  return withTransaction(async (session) => {
    const order = await findOpenOffer(orderId, pharmacyId, session, { requireUnexpired });
    if (!order) return null;
    if (!(await closeOffer(order, outcome, session))) return null;
    return offerNext(orderId, session);
  });
}

class StockChangedError extends Error {
  constructor(item) {
    super(`Not enough stock for ${item.name}`);
    this.item = item;
  }
}

/**
 * Pharmacy accepts its open offer. In ONE transaction:
 *   1. guarded claim of the order (still this pharmacy's unexpired offer),
 *   2. conditional stock deduction for every item (stock >= qty),
 *   3. payment AUTHORIZED → PAID (COD stays PENDING until delivery).
 * If any item is short, the whole transaction rolls back, the offer is treated as
 * rejected and the order moves to the next pharmacy.
 */
export async function acceptOffer(orderId, pharmacyId, userId) {
  try {
    return await withTransaction(async (session) => {
      const order = await findOpenOffer(orderId, pharmacyId, session);
      if (!order) {
        throw ApiError.conflict('This offer is no longer available (expired, cancelled or reassigned)', 'OFFER_UNAVAILABLE');
      }
      assertTransition(order.status, S.PHARMACY_ACCEPTED, ROLES.PHARMACY);

      const set = {};
      for (const [i, item] of order.items.entries()) {
        const inv = await Inventory.findOneAndUpdate(
          { pharmacy: pharmacyId, medicine: item.medicine, isAvailable: true, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { session, returnDocument: 'after' }
        ).lean();
        if (!inv) throw new StockChangedError(item);
        if (inv.pharmacyPrice != null) set[`items.${i}.pharmacyUnitPrice`] = inv.pharmacyPrice;
      }

      const idx = order.dispatch.attempts.length - 1;
      const now = new Date();
      if (order.payment.status === P.AUTHORIZED) {
        set['payment.status'] = P.PAID;
        set['payment.paidAt'] = now;
      }
      const res = await Order.updateOne(
        { _id: orderId, status: S.PHARMACY_NOTIFIED, 'dispatch.offerSeq': order.dispatch.offerSeq },
        {
          $set: {
            ...set,
            status: S.PHARMACY_ACCEPTED,
            pharmacy: pharmacyId,
            acceptedAt: now,
            [`dispatch.attempts.${idx}.outcome`]: OFFER_OUTCOME.ACCEPTED,
            [`dispatch.attempts.${idx}.respondedAt`]: now,
          },
          $unset: { 'dispatch.currentOffer': 1 },
          $push: { statusHistory: historyEntry(S.PHARMACY_ACCEPTED, ROLES.PHARMACY, { userId }) },
        },
        { session }
      );
      if (res.modifiedCount !== 1) throw ApiError.conflict('This offer is no longer available', 'OFFER_UNAVAILABLE');

      const pharmacy = await Pharmacy.findById(pharmacyId).select('name').session(session).lean();
      await notify(
        {
          user: order.customer,
          type: NOTIFICATION_TYPES.ORDER_UPDATE,
          title: `Order ${order.orderNumber} accepted`,
          message: `${pharmacy.name} accepted your order and will start preparing it shortly.`,
          order: orderId,
        },
        session
      );
      return Order.findById(orderId).session(session).lean();
    });
  } catch (err) {
    if (!(err instanceof StockChangedError)) throw err;
    await passOn(orderId, pharmacyId, OFFER_OUTCOME.REJECTED, { requireUnexpired: false });
    throw ApiError.conflict(
      `You no longer have enough stock of ${err.item.name}. The order has been passed to another pharmacy.`,
      'STOCK_CHANGED'
    );
  }
}

/** Pharmacy declines its open offer → next pharmacy (or cancellation). */
export async function rejectOffer(orderId, pharmacyId) {
  const result = await passOn(orderId, pharmacyId, OFFER_OUTCOME.REJECTED, { requireUnexpired: false });
  if (!result) throw ApiError.conflict('This offer is no longer available', 'OFFER_UNAVAILABLE');
  return result;
}

/** Releases every offer held by a pharmacy that just went offline. */
export async function releaseOffersFor(pharmacyId) {
  const held = await Order.find({ status: S.PHARMACY_NOTIFIED, 'dispatch.currentOffer.pharmacy': pharmacyId })
    .select('_id')
    .lean();
  for (const { _id } of held) await passOn(_id, pharmacyId, OFFER_OUTCOME.RELEASED, { requireUnexpired: false });
  return held.length;
}

/** Job: expire offers past their window and move each order on. Safe to run concurrently/repeatedly. */
export async function expireStaleOffers(now = new Date()) {
  const stale = await Order.find({ status: S.PHARMACY_NOTIFIED, 'dispatch.currentOffer.expiresAt': { $lte: now } })
    .select('_id dispatch.currentOffer.pharmacy')
    .lean();
  let n = 0;
  for (const o of stale) {
    const done = await withTransaction(async (session) => {
      const order = await Order.findOne({
        _id: o._id,
        status: S.PHARMACY_NOTIFIED,
        'dispatch.currentOffer.pharmacy': o.dispatch.currentOffer.pharmacy,
        'dispatch.currentOffer.expiresAt': { $lte: now },
      })
        .session(session)
        .lean();
      if (!order || !(await closeOffer(order, OFFER_OUTCOME.EXPIRED, session))) return false;
      await offerNext(o._id, session);
      return true;
    });
    if (done) n++;
  }
  return n;
}
