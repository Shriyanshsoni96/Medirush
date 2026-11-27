import { NOTIFICATION_TYPES, ORDER_STATUS as S, PAYMENT_STATUS as P } from '../constants/index.js';
import { CANCEL_REASON_TEXT } from '../constants/statusLabels.js';
import { Inventory, Order } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertTransition, historyEntry } from '../utils/orderStateMachine.js';
import { notify } from './notification.service.js';

/** Statuses in which stock has already been deducted from the accepting pharmacy. */
export const STOCK_HELD_STATUSES = Object.freeze([
  S.PHARMACY_ACCEPTED,
  S.PREPARING,
  S.PACKED,
  S.READY_FOR_PICKUP,
  S.RIDER_ASSIGNED,
]);

/** Puts an order's items back into the accepting pharmacy's stock. */
export async function restockOrder(order, session) {
  if (!order.pharmacy) return;
  for (const item of order.items) {
    await Inventory.updateOne(
      { pharmacy: order.pharmacy, medicine: item.medicine },
      { $inc: { stock: item.quantity } },
      { session }
    );
  }
}

/**
 * Payment effect of cancelling: money never taken is VOIDED (customer not charged);
 * money already captured is REFUNDED (simulated).
 */
export function paymentFieldsOnCancel(payment) {
  const now = new Date();
  if (payment.status === P.PAID) return { 'payment.status': P.REFUNDED, 'payment.refundedAt': now };
  if (payment.status === P.PENDING || payment.status === P.AUTHORIZED) {
    return { 'payment.status': P.VOIDED, 'payment.voidedAt': now };
  }
  return {}; // FAILED stays FAILED: nothing was ever charged
}

/**
 * Cancels `order` (a document read inside `session`) with a status-guarded write.
 * Throws 409 if the order moved on concurrently, so callers never cancel stale state.
 */
export async function cancelOrderTx(order, { actor, userId, reason, note }, session) {
  assertTransition(order.status, S.CANCELLED, actor);

  const res = await Order.updateOne(
    { _id: order._id, status: order.status },
    {
      $set: {
        status: S.CANCELLED,
        cancellation: { byRole: actor, byUser: userId, reason, at: new Date() },
        ...paymentFieldsOnCancel(order.payment),
      },
      $unset: { 'dispatch.currentOffer': 1, paymentExpiresAt: 1 },
      $push: { statusHistory: historyEntry(S.CANCELLED, actor, { userId, note: note ?? reason }) },
    },
    { session }
  );
  if (res.modifiedCount !== 1) {
    throw ApiError.conflict('This order was updated by someone else. Please refresh.', 'ORDER_CHANGED');
  }

  if (STOCK_HELD_STATUSES.includes(order.status)) await restockOrder(order, session);

  await notify(
    {
      user: order.customer,
      type: NOTIFICATION_TYPES.ORDER_UPDATE,
      title: `Order ${order.orderNumber} cancelled`,
      message: CANCEL_REASON_TEXT[reason] ?? 'Your order was cancelled.',
      order: order._id,
    },
    session
  );
}
