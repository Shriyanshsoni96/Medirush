import { randomInt } from 'node:crypto';
import { Counter } from '../models/index.js';

/** YYMMDD in India Standard Time, so order numbers roll over at local midnight. */
export function istDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}${get('month')}${get('day')}`;
}

/** Human-readable, unique order number, e.g. MR-261127-00042 (atomic daily counter). */
export async function generateOrderNumber(date = new Date(), session) {
  const key = istDateKey(date);
  const seq = await Counter.next(`order-${key}`, session);
  return `MR-${key}-${String(seq).padStart(5, '0')}`;
}

/** Random 4-digit delivery verification code (0000–9999), cryptographically generated. */
export const generateDeliveryCode = () => String(randomInt(0, 10_000)).padStart(4, '0');
