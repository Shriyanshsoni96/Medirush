import { z } from 'zod';
import { DELIVERY_STATUS, GST_RATES, MEDICINE_FORMS, ORDER_STATUS } from '../constants/index.js';
import { paginationQuery } from '../utils/pagination.js';
import { objectId } from './common.js';

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,140}$/, 'Invalid slug');
const money = z.number().min(0).max(1_000_000);

export const adminOrdersQuery = z.object({
  status: z.enum(Object.values(ORDER_STATUS)).optional(),
  search: z.string().trim().max(30).optional(),
  ...paginationQuery,
});

export const adminDeliveriesQuery = z.object({
  status: z.enum(Object.values(DELIVERY_STATUS)).optional(),
  ...paginationQuery,
});

export const adminCancelSchema = z.object({ reason: z.string().trim().min(3).max(300) });
export const assignRiderSchema = z.object({ riderId: objectId });

const medicineFields = {
  name: z.string().trim().min(2).max(120),
  slug: slug.optional(),
  genericName: z.string().trim().max(200).optional(),
  manufacturer: z.string().trim().max(100).optional(),
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().max(2000).optional(),
  form: z.enum(MEDICINE_FORMS).optional(),
  packSize: z.string().trim().min(1).max(60),
  mrp: money,
  sellingPrice: money,
  gstRate: z.union(GST_RATES.map((r) => z.literal(r))).optional(),
  hsnCode: z.string().trim().max(10).optional(),
  requiresPrescription: z.boolean().optional(),
  images: z.array(z.url()).max(10).optional(),
  tags: z.array(z.string().trim().toLowerCase().max(30)).max(20).optional(),
  isActive: z.boolean().optional(),
};

export const medicineCreateSchema = z
  .object(medicineFields)
  .refine((v) => v.sellingPrice <= v.mrp, { message: 'Selling price cannot exceed MRP', path: ['sellingPrice'] });

export const medicineUpdateSchema = z
  .object(medicineFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })
  .refine((v) => v.mrp === undefined || v.sellingPrice === undefined || v.sellingPrice <= v.mrp, {
    message: 'Selling price cannot exceed MRP',
    path: ['sellingPrice'],
  });

const categoryFields = {
  name: z.string().trim().min(2).max(60),
  slug: slug.optional(),
  description: z.string().trim().max(200).optional(),
  icon: z.string().trim().max(40).optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
};
export const categoryCreateSchema = z.object(categoryFields);
export const categoryUpdateSchema = z.object(categoryFields).partial();

const templateFields = {
  name: z.string().trim().min(2).max(80),
  slug: slug.optional(),
  description: z.string().trim().max(400).optional(),
  image: z.url().optional(),
  items: z.array(z.object({ medicineId: objectId, quantity: z.number().int().min(1).max(10) })).min(1).max(30),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
};
export const templateCreateSchema = z.object(templateFields);
export const templateUpdateSchema = z.object(templateFields).partial();
