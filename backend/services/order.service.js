import { randomBytes } from 'node:crypto';
import { business } from '../config/business.js';
import { ORDER_STATUS as S, PAYMENT_METHOD, PAYMENT_STATUS as P, ROLES } from '../constants/index.js';
import { CANCEL_REASON } from '../constants/statusLabels.js';
import { Delivery, Order, Pharmacy } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { generateDeliveryCode, generateOrderNumber } from '../utils/orderNumber.js';
import { assertTransition, CUSTOMER_CANCELLABLE, historyEntry, SYSTEM, TERMINAL_STATUSES } from '../utils/orderStateMachine.js';
import { pageResult, toSkip } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { serializeCustomerOrder } from '../serializers/order.serializer.js';
import { toAddressSnapshot } from './address.service.js';
import { buildQuote } from './billing.service.js';
import { findFulfillingPharmacies } from './eligibility.service.js';
import { startDispatch } from './dispatch.service.js';
import { cancelOrderTx } from './orderLifecycle.service.js';
import { getReviewForOrder } from './review.service.js';

const minutes = (n) => n * 60_000;

async function loadForCustomer(orderId, customerId, { session } = {}) {
  const order = await Order.findOne({ _id: orderId, customer: customerId })
    .select('+deliveryCode')
    .session(session ?? null)
    .lean();
  if (!order) throw ApiError.notFound('Order not found');
  return order;
}

async function present(order) {
  const [pharmacy, delivery, review] = await Promise.all([
    order.pharmacy ? Pharmacy.findById(order.pharmacy).select('name phone address').lean() : null,
    order.delivery
      ? Delivery.findById(order.delivery)
          .select('status rider')
          .populate({ path: 'rider', select: 'vehicleType user', populate: { path: 'user', select: 'name phone' } })
          .lean()
      : null,
    order.isReviewed ? getReviewForOrder(order._id) : null,
  ]);
  return { ...serializeCustomerOrder(order, { pharmacy, delivery }), review };
}

/** Re-checks who can fulfil the order *now* (used when a prepaid order becomes payable). */
async function currentCandidates(order, session) {
  const items = order.items.map((i) => ({ medicineId: String(i.medicine), quantity: i.quantity }));
  return (await findFulfillingPharmacies(items, order.deliveryPincode, { session })).pharmacies;
}

/**
 * Places an order. Re-runs the quote inside the transaction so price/stock are checked
 * at the moment of placing. COD dispatches immediately; ONLINE/CARD wait for demo payment.
 */
export async function placeOrder(customerId, { items, addressId, paymentMethod }) {
  const orderId = await withTransaction(async (session) => {
    const { quote, internal } = await buildQuote(customerId, { items, addressId }, { session });
    if (!internal.fulfillable) {
      throw ApiError.conflict('Some items in your cart can no longer be fulfilled', 'CART_NOT_FULFILLABLE', {
        issues: quote.issues,
      });
    }

    const now = new Date();
    const isCod = paymentMethod === PAYMENT_METHOD.COD;
    const status = isCod ? S.PLACED : S.PENDING_PAYMENT;

    const [order] = await Order.create(
      [
        {
          orderNumber: await generateOrderNumber(now, session),
          customer: customerId,
          items: internal.lines,
          pricing: internal.pricing,
          deliveryAddress: toAddressSnapshot(internal.address),
          deliveryPincode: internal.pincode,
          payment: { method: paymentMethod, status: P.PENDING, isDemo: true },
          paymentExpiresAt: isCod ? undefined : new Date(now.getTime() + minutes(business.paymentPendingTtlMin)),
          status,
          statusHistory: [historyEntry(status, ROLES.CUSTOMER, { userId: customerId })],
          requiresPrescription: internal.requiresPrescription,
          deliveryCode: generateDeliveryCode(),
        },
      ],
      { session }
    );

    if (isCod) await startDispatch(order._id, internal.pharmacies, session);
    return order._id;
  });

  return present(await loadForCustomer(orderId, customerId));
}

/**
 * Simulated payment for ONLINE/CARD. No card or bank data is ever accepted.
 * success → AUTHORIZED (captured only when a pharmacy accepts) and dispatch starts.
 * failure → FAILED; the customer may retry or switch to Cash on Delivery.
 */
export async function demoPayment(customerId, orderId, { outcome }) {
  await withTransaction(async (session) => {
    const order = await loadForCustomer(orderId, customerId, { session });
    if (order.payment.method === PAYMENT_METHOD.COD) throw ApiError.badRequest('This is a Cash on Delivery order');
    if (order.status !== S.PENDING_PAYMENT) {
      throw ApiError.conflict('This order is not awaiting payment', 'NOT_AWAITING_PAYMENT');
    }
    if (order.paymentExpiresAt && order.paymentExpiresAt <= new Date()) {
      await cancelOrderTx(order, { actor: SYSTEM, reason: CANCEL_REASON.PAYMENT_TIMEOUT }, session);
      return;
    }

    const now = new Date();
    if (outcome === 'failure') {
      const res = await Order.updateOne(
        { _id: orderId, status: S.PENDING_PAYMENT },
        { $set: { 'payment.status': P.FAILED, 'payment.failedAt': now } },
        { session }
      );
      if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed, please refresh', 'ORDER_CHANGED');
      return;
    }

    assertTransition(S.PENDING_PAYMENT, S.PLACED, SYSTEM);
    const res = await Order.updateOne(
      { _id: orderId, status: S.PENDING_PAYMENT },
      {
        $set: {
          status: S.PLACED,
          'payment.status': P.AUTHORIZED,
          'payment.authorizedAt': now,
          'payment.demoTxnRef': `DEMO-${randomBytes(5).toString('hex').toUpperCase()}`,
        },
        $unset: { paymentExpiresAt: 1 },
        $push: { statusHistory: historyEntry(S.PLACED, SYSTEM, { note: 'Demo payment authorised' }) },
      },
      { session }
    );
    if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed, please refresh', 'ORDER_CHANGED');
    await startDispatch(orderId, await currentCandidates(order, session), session);
  });
  return present(await loadForCustomer(orderId, customerId));
}

/** An unpaid ONLINE/CARD order can fall back to Cash on Delivery. */
export async function switchToCod(customerId, orderId) {
  await withTransaction(async (session) => {
    const order = await loadForCustomer(orderId, customerId, { session });
    if (order.status !== S.PENDING_PAYMENT) throw ApiError.conflict('This order is not awaiting payment', 'NOT_AWAITING_PAYMENT');

    const res = await Order.updateOne(
      { _id: orderId, status: S.PENDING_PAYMENT },
      {
        $set: { status: S.PLACED, 'payment.method': PAYMENT_METHOD.COD, 'payment.status': P.PENDING },
        $unset: { paymentExpiresAt: 1, 'payment.failedAt': 1 },
        $push: { statusHistory: historyEntry(S.PLACED, ROLES.CUSTOMER, { userId: customerId, note: 'Switched to Cash on Delivery' }) },
      },
      { session }
    );
    if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed, please refresh', 'ORDER_CHANGED');
    await startDispatch(orderId, await currentCandidates(order, session), session);
  });
  return present(await loadForCustomer(orderId, customerId));
}

/** Customers may cancel only until a pharmacy accepts. */
export async function cancelByCustomer(customerId, orderId) {
  await withTransaction(async (session) => {
    const order = await loadForCustomer(orderId, customerId, { session });
    if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
      throw ApiError.conflict(
        'This order can no longer be cancelled because the pharmacy has already accepted it. Please contact support.',
        'CANCEL_NOT_ALLOWED'
      );
    }
    await cancelOrderTx(
      order,
      { actor: ROLES.CUSTOMER, userId: customerId, reason: CANCEL_REASON.CUSTOMER_REQUEST },
      session
    );
  });
  return present(await loadForCustomer(orderId, customerId));
}

export async function listMyOrders(customerId, { scope, page, limit }) {
  const filter = { customer: customerId };
  if (scope === 'active') filter.status = { $nin: TERMINAL_STATUSES };
  if (scope === 'past') filter.status = { $in: TERMINAL_STATUSES };
  const [rows, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(toSkip({ page, limit })).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return pageResult(
    rows.map((o) => serializeCustomerOrder(o, { detail: false })),
    total,
    { page, limit }
  );
}

export async function getMyOrder(customerId, orderId) {
  return present(await loadForCustomer(orderId, customerId));
}

/** Job: cancel prepaid orders whose demo payment window lapsed (customer never charged). */
export async function expireUnpaidOrders(now = new Date()) {
  const stale = await Order.find({ status: S.PENDING_PAYMENT, paymentExpiresAt: { $lte: now } }).select('_id').lean();
  let n = 0;
  for (const { _id } of stale) {
    const done = await withTransaction(async (session) => {
      const order = await Order.findOne({ _id, status: S.PENDING_PAYMENT, paymentExpiresAt: { $lte: now } })
        .session(session)
        .lean();
      if (!order) return false;
      await cancelOrderTx(order, { actor: SYSTEM, reason: CANCEL_REASON.PAYMENT_TIMEOUT }, session);
      return true;
    });
    if (done) n++;
  }
  return n;
}
