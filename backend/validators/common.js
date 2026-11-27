import mongoose from 'mongoose';
import { z } from 'zod';
import { INDIAN_MOBILE_REGEX, PINCODE_REGEX } from '../constants/index.js';

export const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), { message: 'Invalid id' });

export const idParam = z.object({ id: objectId });

export const pincode = z.string().trim().regex(PINCODE_REGEX, 'Pincode must be 6 digits');
export const mobile = z.string().trim().regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit mobile number');
export const email = z.email('Enter a valid email').trim().toLowerCase().max(120);

/** bcrypt only uses the first 72 bytes, so cap there. */
export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const personName = z.string().trim().min(2, 'Name is too short').max(80);

export const addressInput = z.object({
  line1: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional(),
  landmark: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode,
});

export const servicePincodes = z
  .array(pincode)
  .min(1, 'Add at least one service pincode')
  .max(20)
  .transform((arr) => [...new Set(arr)]);
