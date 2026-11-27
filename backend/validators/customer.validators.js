import { z } from 'zod';
import { mobile, password, personName, pincode } from './common.js';

export const profileUpdateSchema = z
  .object({ name: personName.optional(), phone: mobile.optional() })
  .refine((v) => v.name !== undefined || v.phone !== undefined, { message: 'Nothing to update' });

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72),
  newPassword: password,
});

export const frequentQuery = z.object({
  pincode: pincode.optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});
