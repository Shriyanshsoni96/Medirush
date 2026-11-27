import { z } from 'zod';

export const MAX_PAGE_SIZE = 50;

/** Zod fields for ?page=&limit= query params. */
export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
};

export const toSkip = ({ page, limit }) => (page - 1) * limit;

export const pageResult = (items, total, { page, limit }) => ({
  items,
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

/** Escapes user input for safe use inside a RegExp. */
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
