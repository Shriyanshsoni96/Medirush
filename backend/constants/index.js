/**
 * Single source of truth for enums. Status models are intentionally separate:
 * order status, payment status, delivery status and account status never mix.
 */

export const ROLES = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  PHARMACY: 'PHARMACY',
  RIDER: 'RIDER',
  ADMIN: 'ADMIN',
});

export const ACCOUNT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
});

export const ORDER_STATUS = Object.freeze({
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PLACED: 'PLACED',
  PHARMACY_NOTIFIED: 'PHARMACY_NOTIFIED',
  PHARMACY_ACCEPTED: 'PHARMACY_ACCEPTED',
  PREPARING: 'PREPARING',
  PACKED: 'PACKED',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  RIDER_ASSIGNED: 'RIDER_ASSIGNED',
  PICKED_UP: 'PICKED_UP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  DELIVERY_FAILED: 'DELIVERY_FAILED',
  RETURNED_TO_PHARMACY: 'RETURNED_TO_PHARMACY',
  CANCELLED: 'CANCELLED',
});

export const PAYMENT_METHOD = Object.freeze({
  COD: 'COD',
  ONLINE: 'ONLINE',
  CARD: 'CARD',
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  AUTHORIZED: 'AUTHORIZED',
  PAID: 'PAID',
  FAILED: 'FAILED',
  VOIDED: 'VOIDED',
  REFUNDED: 'REFUNDED',
});

export const DELIVERY_STATUS = Object.freeze({
  SEARCHING: 'SEARCHING',
  ACCEPTED: 'ACCEPTED',
  AT_PHARMACY: 'AT_PHARMACY',
  PICKED_UP: 'PICKED_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  ARRIVED: 'ARRIVED',
  DELIVERED: 'DELIVERED',
  FAILED: 'FAILED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED',
});

/** Delivery statuses during which the rider is "busy". */
export const ACTIVE_DELIVERY_STATUSES = Object.freeze([
  DELIVERY_STATUS.ACCEPTED,
  DELIVERY_STATUS.AT_PHARMACY,
  DELIVERY_STATUS.PICKED_UP,
  DELIVERY_STATUS.IN_TRANSIT,
  DELIVERY_STATUS.ARRIVED,
]);

export const OFFER_OUTCOME = Object.freeze({
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  RELEASED: 'RELEASED', // pharmacy went offline while holding the offer
  SKIPPED: 'SKIPPED', // next pharmacy was no longer eligible when its turn came
});

export const DELIVERY_FAILURE_REASON = Object.freeze({
  RX_NOT_PRODUCED: 'RX_NOT_PRODUCED',
  CUSTOMER_UNREACHABLE: 'CUSTOMER_UNREACHABLE',
  CUSTOMER_REFUSED: 'CUSTOMER_REFUSED',
  OTHER: 'OTHER',
});

export const MEDICINE_FORMS = Object.freeze([
  'TABLET',
  'CAPSULE',
  'SYRUP',
  'SUSPENSION',
  'DROPS',
  'SPRAY',
  'GEL',
  'CREAM',
  'OINTMENT',
  'POWDER',
  'SACHET',
  'LIQUID',
  'LOZENGE',
  'BANDAGE',
  'DEVICE',
  'OTHER',
]);

export const GST_RATES = Object.freeze([0, 5, 12, 18, 28]);

export const VEHICLE_TYPES = Object.freeze(['BICYCLE', 'SCOOTER', 'MOTORCYCLE', 'EV_SCOOTER']);

export const NOTIFICATION_TYPES = Object.freeze({
  ORDER_UPDATE: 'ORDER_UPDATE',
  NEW_OFFER: 'NEW_OFFER',
  DELIVERY_UPDATE: 'DELIVERY_UPDATE',
  ACCOUNT: 'ACCOUNT',
});

export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
