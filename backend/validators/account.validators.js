import { z } from 'zod';
import { ACCOUNT_STATUS } from '../constants/index.js';
import { mobile, servicePincodes } from './common.js';

export const availabilitySchema = z.object({ isOnline: z.boolean() });

/** Editable pharmacy details. Name, licence and address are verified at approval and stay fixed. */
export const pharmacyProfileUpdateSchema = z
  .object({
    phone: mobile.optional(),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[0-9A-Z]{15}$/, 'GSTIN must be 15 characters')
      .optional(),
    servicePincodes: servicePincodes.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const accountStatusQuery = z.object({
  status: z.enum(Object.values(ACCOUNT_STATUS)).optional(),
});

export const accountStatusUpdateSchema = z
  .object({
    accountStatus: z.enum([ACCOUNT_STATUS.APPROVED, ACCOUNT_STATUS.REJECTED, ACCOUNT_STATUS.SUSPENDED]),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.accountStatus === ACCOUNT_STATUS.APPROVED || (v.reason && v.reason.length >= 3), {
    message: 'A reason is required when rejecting or suspending',
    path: ['reason'],
  });
