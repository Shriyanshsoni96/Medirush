import { z } from 'zod';
import { paginationQuery } from '../utils/pagination.js';
import { objectId } from './common.js';

const stock = z.number().int().min(0).max(100_000);
const price = z.number().min(0).max(1_000_000);
const threshold = z.number().int().min(0).max(10_000);

export const inventoryListQuery = z.object({
  search: z.string().trim().min(1).max(60).optional(),
  filter: z.enum(['all', 'low', 'out', 'unavailable']).default('all'),
  ...paginationQuery,
});

export const pharmacyCatalogQuery = z.object({
  search: z.string().trim().min(1).max(60).optional(),
  category: z.string().trim().toLowerCase().max(60).optional(),
  ...paginationQuery,
});

export const inventoryCreateSchema = z.object({
  medicineId: objectId,
  stock,
  pharmacyPrice: price.optional(),
  lowStockThreshold: threshold.optional(),
  isAvailable: z.boolean().optional(),
});

export const inventoryUpdateSchema = z
  .object({
    stock: stock.optional(),
    adjustBy: z.number().int().min(-100_000).max(100_000).refine((n) => n !== 0, 'adjustBy cannot be 0').optional(),
    pharmacyPrice: price.optional(),
    lowStockThreshold: threshold.optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine((v) => !(v.stock !== undefined && v.adjustBy !== undefined), {
    message: 'Use either stock (set) or adjustBy (add/remove), not both',
    path: ['adjustBy'],
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

/** Defaults to the last 30 days. Dates are ISO strings (YYYY-MM-DD or full timestamps). */
export const statsQuery = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .transform(({ from, to }) => {
    const end = to ?? new Date();
    const start = from ?? new Date(end.getTime() - 30 * 86_400_000);
    return { from: start, to: end };
  })
  .refine((v) => v.from <= v.to, { message: '"from" must be before "to"', path: ['from'] });
