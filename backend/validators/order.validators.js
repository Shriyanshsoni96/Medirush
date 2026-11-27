import { z } from 'zod';
import { business } from '../config/business.js';
import { ORDER_STATUS, PAYMENT_METHOD } from '../constants/index.js';
import { paginationQuery } from '../utils/pagination.js';
import { objectId, pincode } from './common.js';

export const placeOrderSchema = z.object({
  items: z
    .array(z.object({ medicineId: objectId, quantity: z.number().int().min(1).max(business.maxQtyPerItem) }))
    .min(1, 'Your cart is empty')
    .max(50),
  addressId: objectId,
  paymentMethod: z.enum(Object.values(PAYMENT_METHOD)),
});

/** Only the simulated outcome is accepted — card/bank fields are stripped and never stored. */
export const demoPaymentSchema = z.object({ outcome: z.enum(['success', 'failure']) });

export const myOrdersQuery = z.object({
  scope: z.enum(['all', 'active', 'past']).default('all'),
  ...paginationQuery,
});

export const pharmacyOrdersQuery = z.object({
  tab: z.enum(['accepted', 'preparing', 'packed', 'ready', 'dispatched', 'completed', 'cancelled', 'returns', 'rejected']),
  ...paginationQuery,
});

const stars = z.number().int().min(1).max(5);
export const reviewSchema = z.object({
  rating: stars,
  pharmacyRating: stars.optional(),
  riderRating: stars.optional(),
  comment: z.string().trim().max(1000).optional(),
});

export const pharmacyStatusSchema = z.object({
  status: z.enum([ORDER_STATUS.PREPARING, ORDER_STATUS.PACKED, ORDER_STATUS.READY_FOR_PICKUP]),
});

export const cartItems = z
  .array(
    z.object({
      medicineId: objectId,
      quantity: z.number().int().min(1).max(business.maxQtyPerItem),
    })
  )
  .min(1, 'Your cart is empty')
  .max(50);

/** Either a saved address (normal checkout) or just a pincode (pre-address cart check). */
export const quoteSchema = z
  .object({
    items: cartItems,
    addressId: objectId.optional(),
    pincode: pincode.optional(),
  })
  .refine((v) => v.addressId || v.pincode, { message: 'Choose a delivery address', path: ['addressId'] });
