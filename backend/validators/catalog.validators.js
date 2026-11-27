import { z } from 'zod';
import { paginationQuery } from '../utils/pagination.js';
import { pincode } from './common.js';

const boolString = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

export const medicineSearchQuery = z.object({
  search: z.string().trim().min(1).max(60).optional(),
  category: z.string().trim().toLowerCase().max(60).optional(),
  pincode: pincode.optional(),
  inStock: boolString.optional(),
  rx: boolString.optional(),
  sort: z.enum(['relevance', 'popular', 'price_asc', 'price_desc', 'discount', 'name']).default('relevance'),
  ...paginationQuery,
});

export const pincodeQuery = z.object({ pincode: pincode.optional() });

export const listLimitQuery = z.object({
  pincode: pincode.optional(),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});

export const slugParam = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,140}$/, 'Invalid slug'),
});
