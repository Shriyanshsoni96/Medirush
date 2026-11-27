import { ORDER_STATUS as S, ROLES } from '../constants/index.js';
import { ApiError } from './ApiError.js';

export const SYSTEM = 'SYSTEM';
const { CUSTOMER, PHARMACY, RIDER, ADMIN } = ROLES;

/**
 * The only legal order status transitions, and who may perform each one.
 * Every status write in the codebase goes through assertTransition() AND a
 * status-guarded update ({ _id, status: from }), so illegal jumps and races
 * are both impossible.
 */
export const TRANSITIONS = Object.freeze({
  [S.PENDING_PAYMENT]: { [S.PLACED]: [SYSTEM], [S.CANCELLED]: [CUSTOMER, SYSTEM, ADMIN] },
  [S.PLACED]: { [S.PHARMACY_NOTIFIED]: [SYSTEM], [S.CANCELLED]: [CUSTOMER, SYSTEM, ADMIN] },
  [S.PHARMACY_NOTIFIED]: { [S.PHARMACY_ACCEPTED]: [PHARMACY], [S.CANCELLED]: [CUSTOMER, SYSTEM, ADMIN] },
  [S.PHARMACY_ACCEPTED]: { [S.PREPARING]: [PHARMACY], [S.CANCELLED]: [ADMIN] },
  [S.PREPARING]: { [S.PACKED]: [PHARMACY], [S.CANCELLED]: [ADMIN] },
  [S.PACKED]: { [S.READY_FOR_PICKUP]: [PHARMACY], [S.CANCELLED]: [ADMIN] },
  [S.READY_FOR_PICKUP]: { [S.RIDER_ASSIGNED]: [RIDER, ADMIN], [S.CANCELLED]: [ADMIN] },
  [S.RIDER_ASSIGNED]: { [S.PICKED_UP]: [RIDER], [S.READY_FOR_PICKUP]: [ADMIN], [S.CANCELLED]: [ADMIN] },
  [S.PICKED_UP]: { [S.OUT_FOR_DELIVERY]: [RIDER] },
  [S.OUT_FOR_DELIVERY]: { [S.DELIVERED]: [RIDER], [S.DELIVERY_FAILED]: [RIDER] },
  [S.DELIVERY_FAILED]: { [S.RETURNED_TO_PHARMACY]: [PHARMACY] },
  [S.DELIVERED]: {},
  [S.RETURNED_TO_PHARMACY]: {},
  [S.CANCELLED]: {},
});

export const TERMINAL_STATUSES = Object.freeze(
  Object.entries(TRANSITIONS)
    .filter(([, to]) => Object.keys(to).length === 0)
    .map(([s]) => s)
);

/** Statuses in which the customer may still cancel (until a pharmacy accepts). */
export const CUSTOMER_CANCELLABLE = Object.freeze(
  Object.entries(TRANSITIONS)
    .filter(([, to]) => to[S.CANCELLED]?.includes(CUSTOMER))
    .map(([s]) => s)
);

export function canTransition(from, to, actor) {
  return Boolean(TRANSITIONS[from]?.[to]?.includes(actor));
}

export function assertTransition(from, to, actor) {
  if (!canTransition(from, to, actor)) throw ApiError.invalidTransition(from, to);
}

/** Builds a statusHistory entry. */
export const historyEntry = (status, actor, { userId, note } = {}) => ({
  status,
  at: new Date(),
  byRole: actor,
  byUser: userId,
  note,
});
