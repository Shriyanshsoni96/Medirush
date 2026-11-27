import { z } from 'zod';
import { DELIVERY_FAILURE_REASON, DELIVERY_STATUS as D } from '../constants/index.js';
import { paginationQuery } from '../utils/pagination.js';

export const riderStepSchema = z.object({
  status: z.enum([D.AT_PHARMACY, D.PICKED_UP, D.IN_TRANSIT, D.ARRIVED]),
});

export const completeSchema = z.object({
  deliveryCode: z.string().trim().regex(/^\d{4}$/, 'Enter the 4-digit code'),
  rxVerified: z.boolean().optional(),
  cashCollected: z.boolean().optional(),
});

export const failSchema = z
  .object({
    reason: z.enum(Object.values(DELIVERY_FAILURE_REASON)),
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.reason !== DELIVERY_FAILURE_REASON.OTHER || (v.note && v.note.length >= 3), {
    message: 'Describe what happened',
    path: ['note'],
  });

export const historyQuery = z.object({
  status: z.enum(['completed', 'failed']).default('completed'),
  ...paginationQuery,
});
