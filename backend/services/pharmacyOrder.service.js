import { DELIVERY_STATUS, NOTIFICATION_TYPES, OFFER_OUTCOME, ORDER_STATUS as S, ROLES } from '../constants/index.js';
import { paymentFieldsOnCancel, restockOrder } from './orderLifecycle.service.js';
import { Delivery, Order } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertTransition, historyEntry } from '../utils/orderStateMachine.js';
import { pageResult, toSkip } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { serializePharmacyOrder } from '../serializers/order.serializer.js';
import { acceptOffer, rejectOffer } from './dispatch.service.js';
import { createDeliveryForOrder } from './delivery.service.js';
import { notify } from './notification.service.js';

/** Dashboard tabs → filters. Every filter is scoped to the calling pharmacy. */
const TAB_FILTERS = {
  accepted: (p) => ({ pharmacy: p, status: S.PHARMACY_ACCEPTED }),
  preparing: (p) => ({ pharmacy: p, status: S.PREPARING }),
  packed: (p) => ({ pharmacy: p, status: S.PACKED }),
  ready: (p) => ({ pharmacy: p, status: { $in: [S.READY_FOR_PICKUP, S.RIDER_ASSIGNED] } }),
  dispatched: (p) => ({ pharmacy: p, status: { $in: [S.PICKED_UP, S.OUT_FOR_DELIVERY] } }),
  completed: (p) => ({ pharmacy: p, status: S.DELIVERED }),
  cancelled: (p) => ({ pharmacy: p, status: S.CANCELLED }),
  returns: (p) => ({ pharmacy: p, status: { $in: [S.DELIVERY_FAILED, S.RETURNED_TO_PHARMACY] } }),
  // Offers this pharmacy declined, let expire or released by going offline.
  rejected: (p) => ({
    'dispatch.attempts': {
      $elemMatch: {
        pharmacy: p,
        outcome: { $in: [OFFER_OUTCOME.REJECTED, OFFER_OUTCOME.EXPIRED, OFFER_OUTCOME.RELEASED] },
      },
    },
  }),
};

export const PHARMACY_TABS = Object.keys(TAB_FILTERS);

/** What the pharmacy may move the order to next, from each status. */
const NEXT_STEP = {
  [S.PHARMACY_ACCEPTED]: S.PREPARING,
  [S.PREPARING]: S.PACKED,
  [S.PACKED]: S.READY_FOR_PICKUP,
};

const CUSTOMER_MESSAGE = {
  [S.PREPARING]: 'The pharmacy is preparing your medicines.',
  [S.PACKED]: 'Your order is packed.',
  [S.READY_FOR_PICKUP]: 'Your order is ready and we are assigning a rider. Your delivery code is now in the app.',
};

async function withDeliveries(orders) {
  const ids = orders.map((o) => o.delivery).filter(Boolean);
  const deliveries = ids.length ? await Delivery.find({ _id: { $in: ids } }).select('status').lean() : [];
  const byId = new Map(deliveries.map((d) => [String(d._id), d]));
  return orders.map((o) => serializePharmacyOrder(o, { delivery: o.delivery && byId.get(String(o.delivery)) }));
}

/** Open offers for this pharmacy (normally 0 or 1 per order; unexpired only). */
export async function listOffers(pharmacyId) {
  const orders = await Order.find({
    status: S.PHARMACY_NOTIFIED,
    'dispatch.currentOffer.pharmacy': pharmacyId,
    'dispatch.currentOffer.expiresAt': { $gt: new Date() },
  })
    .sort({ 'dispatch.currentOffer.expiresAt': 1 })
    .lean();
  return orders.map((o) => serializePharmacyOrder(o));
}

export async function listOrders(pharmacyId, { tab, page, limit }) {
  const filter = TAB_FILTERS[tab](pharmacyId);
  const sort = ['completed', 'cancelled', 'rejected', 'returns'].includes(tab) ? { updatedAt: -1 } : { acceptedAt: 1 };
  const [rows, total] = await Promise.all([
    Order.find(filter).sort(sort).skip(toSkip({ page, limit })).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  // A rejected offer that was later accepted elsewhere must not leak the new pharmacy's details.
  const items = tab === 'rejected' ? rows.map((o) => serializeRejected(o)) : await withDeliveries(rows);
  return pageResult(items, total, { page, limit });
}

const serializeRejected = (o) => ({
  id: String(o._id),
  orderNumber: o.orderNumber,
  placedAt: o.createdAt,
  amount: o.pricing.grandTotal,
  itemCount: o.items.length,
});

/** Full order, only if it is (or was offered to) this pharmacy. */
export async function getOrder(pharmacyId, orderId) {
  const order = await Order.findOne({
    _id: orderId,
    $or: [
      { pharmacy: pharmacyId },
      { status: S.PHARMACY_NOTIFIED, 'dispatch.currentOffer.pharmacy': pharmacyId },
    ],
  }).lean();
  if (!order) throw ApiError.notFound('Order not found');
  const [dto] = await withDeliveries([order]);
  return dto;
}

export async function accept(pharmacyId, userId, orderId) {
  const order = await acceptOffer(orderId, pharmacyId, userId);
  const [dto] = await withDeliveries([order]);
  return dto;
}

export async function reject(pharmacyId, orderId) {
  await rejectOffer(orderId, pharmacyId);
  return { rejected: true };
}

/**
 * After a failed delivery the pharmacy confirms the parcel is back. In ONE transaction:
 * order → RETURNED_TO_PHARMACY, delivery → RETURNED, stock restored, and payment
 * REFUNDED (prepaid) or VOIDED (COD never collected).
 */
export async function confirmReturn(pharmacyId, userId, orderId) {
  const order = await withTransaction(async (session) => {
    const current = await Order.findOne({ _id: orderId, pharmacy: pharmacyId }).session(session).lean();
    if (!current) throw ApiError.notFound('Order not found');
    assertTransition(current.status, S.RETURNED_TO_PHARMACY, ROLES.PHARMACY);

    const res = await Order.updateOne(
      { _id: orderId, pharmacy: pharmacyId, status: S.DELIVERY_FAILED },
      {
        $set: { status: S.RETURNED_TO_PHARMACY, ...paymentFieldsOnCancel(current.payment) },
        $push: { statusHistory: historyEntry(S.RETURNED_TO_PHARMACY, ROLES.PHARMACY, { userId }) },
      },
      { session }
    );
    if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed, please refresh', 'ORDER_CHANGED');

    await Delivery.updateOne(
      { _id: current.delivery, status: DELIVERY_STATUS.FAILED },
      { $set: { status: DELIVERY_STATUS.RETURNED, returnedAt: new Date() } },
      { session }
    );
    await restockOrder(current, session);
    await notify(
      {
        user: current.customer,
        type: NOTIFICATION_TYPES.ORDER_UPDATE,
        title: `Order ${current.orderNumber} returned`,
        message:
          current.payment.status === 'PAID'
            ? 'Your order was returned to the pharmacy. Your payment has been refunded (demo).'
            : 'Your order was returned to the pharmacy. You have not been charged.',
        order: orderId,
      },
      session
    );
    return Order.findById(orderId).session(session).lean();
  });
  const [dto] = await withDeliveries([order]);
  return dto;
}

/**
 * Preparation workflow: ACCEPTED → PREPARING → PACKED → READY_FOR_PICKUP.
 * Steps cannot be skipped. READY_FOR_PICKUP also opens the rider delivery request.
 */
export async function advanceStatus(pharmacyId, userId, orderId, { status: to }) {
  const order = await withTransaction(async (session) => {
    const current = await Order.findOne({ _id: orderId, pharmacy: pharmacyId }).session(session).lean();
    if (!current) throw ApiError.notFound('Order not found');
    if (NEXT_STEP[current.status] !== to) throw ApiError.invalidTransition(current.status, to);
    assertTransition(current.status, to, ROLES.PHARMACY);

    const set = { status: to };
    if (to === S.READY_FOR_PICKUP) {
      const delivery = await createDeliveryForOrder(current, session);
      set.delivery = delivery._id;
    }
    const res = await Order.updateOne(
      { _id: orderId, pharmacy: pharmacyId, status: current.status },
      { $set: set, $push: { statusHistory: historyEntry(to, ROLES.PHARMACY, { userId }) } },
      { session }
    );
    if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed, please refresh', 'ORDER_CHANGED');

    await notify(
      {
        user: current.customer,
        type: NOTIFICATION_TYPES.ORDER_UPDATE,
        title: `Order ${current.orderNumber}`,
        message: CUSTOMER_MESSAGE[to],
        order: orderId,
      },
      session
    );
    return Order.findById(orderId).session(session).lean();
  });
  const [dto] = await withDeliveries([order]);
  return dto;
}
