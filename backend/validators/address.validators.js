import { z } from 'zod';
import { addressInput, mobile, personName } from './common.js';

const label = z.string().trim().min(1).max(30);

export const addressCreateSchema = addressInput.extend({
  label: label.default('Home'),
  fullName: personName,
  phone: mobile,
  isDefault: z.boolean().optional(),
});

export const addressUpdateSchema = addressCreateSchema
  .partial()
  .extend({ label: label.optional() })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
