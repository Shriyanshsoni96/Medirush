import { ORDER_STATUS as S } from './index.js';

/** Customer-facing timeline (the requirement's 9 visible steps + terminal states). */
export const CUSTOMER_TIMELINE = Object.freeze([
  { key: 'PLACED', label: 'Order Placed', statuses: [S.PLACED] },
  { key: 'PHARMACY_NOTIFIED', label: 'Pharmacy Notified', statuses: [S.PHARMACY_NOTIFIED] },
  { key: 'PHARMACY_ACCEPTED', label: 'Pharmacy Accepted', statuses: [S.PHARMACY_ACCEPTED] },
  { key: 'PREPARING', label: 'Preparing Order', statuses: [S.PREPARING, S.PACKED] },
  { key: 'READY_FOR_PICKUP', label: 'Ready for Pickup', statuses: [S.READY_FOR_PICKUP] },
  { key: 'RIDER_ASSIGNED', label: 'Rider Assigned', statuses: [S.RIDER_ASSIGNED] },
  { key: 'PICKED_UP', label: 'Picked Up', statuses: [S.PICKED_UP] },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', statuses: [S.OUT_FOR_DELIVERY] },
  { key: 'DELIVERED', label: 'Delivered', statuses: [S.DELIVERED] },
]);

export const ORDER_STATUS_LABEL = Object.freeze({
  [S.PENDING_PAYMENT]: 'Awaiting payment',
  [S.PLACED]: 'Order Placed',
  [S.PHARMACY_NOTIFIED]: 'Pharmacy Notified',
  [S.PHARMACY_ACCEPTED]: 'Pharmacy Accepted',
  [S.PREPARING]: 'Preparing Order',
  [S.PACKED]: 'Preparing Order · Packed',
  [S.READY_FOR_PICKUP]: 'Ready for Pickup',
  [S.RIDER_ASSIGNED]: 'Rider Assigned',
  [S.PICKED_UP]: 'Picked Up',
  [S.OUT_FOR_DELIVERY]: 'Out for Delivery',
  [S.DELIVERED]: 'Delivered',
  [S.DELIVERY_FAILED]: 'Delivery Failed',
  [S.RETURNED_TO_PHARMACY]: 'Returned to Pharmacy',
  [S.CANCELLED]: 'Cancelled',
});

/** Machine-readable cancellation reasons. */
export const CANCEL_REASON = Object.freeze({
  CUSTOMER_REQUEST: 'CUSTOMER_REQUEST',
  NO_PHARMACY_AVAILABLE: 'NO_PHARMACY_AVAILABLE',
  PAYMENT_TIMEOUT: 'PAYMENT_TIMEOUT',
  ADMIN: 'ADMIN',
});

export const CANCEL_REASON_TEXT = Object.freeze({
  [CANCEL_REASON.CUSTOMER_REQUEST]: 'Cancelled by you',
  [CANCEL_REASON.NO_PHARMACY_AVAILABLE]:
    'No nearby pharmacy could accept your order. You have not been charged.',
  [CANCEL_REASON.PAYMENT_TIMEOUT]: 'Payment was not completed in time. You have not been charged.',
  [CANCEL_REASON.ADMIN]: 'Cancelled by MediRush support',
});
