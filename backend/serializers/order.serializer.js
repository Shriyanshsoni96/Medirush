import { ORDER_STATUS as S } from '../constants/index.js';
import { CANCEL_REASON_TEXT, CUSTOMER_TIMELINE, ORDER_STATUS_LABEL } from '../constants/statusLabels.js';
import { CUSTOMER_CANCELLABLE } from '../utils/orderStateMachine.js';

/**
 * Role-shaped order DTOs.
 *  - customer: own order, delivery code only once the parcel is ready, never dispatch internals
 *  - pharmacy: fulfilment data, internal cost price, NEVER the delivery code;
 *              customer phone and full address only after the pharmacy accepted
 */

/** Statuses during which the customer sees their delivery code. */
const CODE_VISIBLE = [S.READY_FOR_PICKUP, S.RIDER_ASSIGNED, S.PICKED_UP, S.OUT_FOR_DELIVERY];

const firstAt = (history, statuses) => history.find((h) => statuses.includes(h.status))?.at ?? null;

/** Builds the 9-step customer timeline with done / current / upcoming states. */
export function buildTimeline(order) {
  const history = order.statusHistory ?? [];
  const currentIdx = CUSTOMER_TIMELINE.findIndex((step) => step.statuses.includes(order.status));
  const reachedIdx = CUSTOMER_TIMELINE.reduce(
    (max, step, i) => (history.some((h) => step.statuses.includes(h.status)) ? i : max),
    -1
  );
  return CUSTOMER_TIMELINE.map((step, i) => ({
    key: step.key,
    label: step.key === 'PREPARING' && order.status === S.PACKED ? 'Preparing Order · Packed' : step.label,
    at: firstAt(history, step.statuses),
    state: i === currentIdx ? 'current' : i <= reachedIdx ? 'done' : 'upcoming',
  }));
}

const lineDto = (i) => ({
  medicineId: String(i.medicine),
  name: i.name,
  packSize: i.packSize,
  unitMrp: i.unitMrp,
  unitPrice: i.unitPrice,
  quantity: i.quantity,
  lineMrp: i.lineMrp,
  lineTotal: i.lineTotal,
  requiresPrescription: i.requiresPrescription,
});

const paymentDto = (p) => ({
  method: p.method,
  status: p.status,
  isDemo: p.isDemo,
  demoTxnRef: p.demoTxnRef,
  paidAt: p.paidAt,
});

export function serializeCustomerOrder(order, { pharmacy, delivery, detail = true } = {}) {
  const base = {
    id: String(order._id),
    orderNumber: order.orderNumber,
    status: order.status,
    statusLabel: ORDER_STATUS_LABEL[order.status],
    placedAt: order.createdAt,
    itemCount: order.items.reduce((n, i) => n + i.quantity, 0),
    grandTotal: order.pricing.grandTotal,
    payment: paymentDto(order.payment),
    canCancel: CUSTOMER_CANCELLABLE.includes(order.status),
    canReview: order.status === S.DELIVERED && !order.isReviewed,
    previewItems: order.items.slice(0, 3).map((i) => i.name),
  };
  if (!detail) return base;

  return {
    ...base,
    items: order.items.map(lineDto),
    pricing: { ...order.pricing, config: undefined, taxNote: 'GST included' },
    deliveryAddress: order.deliveryAddress,
    requiresPrescription: order.requiresPrescription,
    timeline: buildTimeline(order),
    paymentExpiresAt: order.status === S.PENDING_PAYMENT ? order.paymentExpiresAt : undefined,
    pharmacy: pharmacy ? { name: pharmacy.name, phone: pharmacy.phone, area: pharmacy.address?.landmark } : null,
    delivery: delivery
      ? {
          status: delivery.status,
          rider: delivery.rider?.user
            ? { name: delivery.rider.user.name, phone: delivery.rider.user.phone, vehicleType: delivery.rider.vehicleType }
            : null,
        }
      : null,
    deliveryCode: CODE_VISIBLE.includes(order.status) ? order.deliveryCode : undefined,
    cancellation: order.cancellation?.at
      ? {
          reason: order.cancellation.reason,
          message: CANCEL_REASON_TEXT[order.cancellation.reason] ?? order.cancellation.reason,
          at: order.cancellation.at,
        }
      : null,
    deliveredAt: order.deliveredAt,
  };
}

export function serializePharmacyOrder(order, { delivery, now = new Date() } = {}) {
  const isOffer = order.status === S.PHARMACY_NOTIFIED;
  const a = order.deliveryAddress;
  return {
    id: String(order._id),
    orderNumber: order.orderNumber,
    status: order.status,
    statusLabel: ORDER_STATUS_LABEL[order.status],
    placedAt: order.createdAt,
    acceptedAt: order.acceptedAt,
    items: order.items.map((i) => ({
      ...lineDto(i),
      ...(isOffer ? {} : { pharmacyUnitPrice: i.pharmacyUnitPrice }),
    })),
    amount: order.pricing.grandTotal,
    subtotal: order.pricing.subtotal,
    payment: { method: order.payment.method, status: order.payment.status },
    requiresPrescription: order.requiresPrescription,
    // Before acceptance a pharmacy sees only the delivery area; contact details after it commits.
    customer: isOffer ? { name: a.fullName } : { name: a.fullName, phone: a.phone },
    deliveryAddress: isOffer
      ? { landmark: a.landmark, city: a.city, state: a.state, pincode: a.pincode }
      : a,
    offer: isOffer
      ? {
          expiresAt: order.dispatch.currentOffer?.expiresAt,
          secondsLeft: Math.max(0, Math.floor((new Date(order.dispatch.currentOffer?.expiresAt) - now) / 1000)),
        }
      : undefined,
    delivery: delivery
      ? { status: delivery.status, searchingForRider: delivery.status === 'SEARCHING' }
      : null,
    cancellation: order.cancellation?.at ? { reason: order.cancellation.reason, at: order.cancellation.at } : null,
    statusHistory: (order.statusHistory ?? []).map((h) => ({ status: h.status, at: h.at, byRole: h.byRole })),
  };
}
