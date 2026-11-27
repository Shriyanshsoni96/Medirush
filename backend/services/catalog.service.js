import { ACCOUNT_STATUS } from '../constants/index.js';
import { Category, Medicine, Pharmacy, Template } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, pageResult, toSkip } from '../utils/pagination.js';
import {
  serializeCategory,
  serializeMedicine,
  serializePublicPharmacy,
  serializeTemplate,
} from '../serializers/catalog.serializer.js';
import { availabilityByMedicine, inStockMedicineIds } from './eligibility.service.js';

const CATEGORY_FIELDS = 'name slug';

export async function listCategories() {
  const cats = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  return cats.map(serializeCategory);
}

const SORTS = {
  relevance: { _relevance: -1, orderCount: -1, name: 1 },
  popular: { orderCount: -1, name: 1 },
  price_asc: { sellingPrice: 1, name: 1 },
  price_desc: { sellingPrice: -1, name: 1 },
  discount: { _discount: -1, name: 1 },
  name: { name: 1 },
};

/**
 * Search/browse the master catalog.
 * - search: word-prefix match on name / generic name / manufacturer / tags (so "dol" finds "Dolo 650")
 * - category: category slug
 * - pincode: adds availability; with inStock=true, hides items no eligible pharmacy has
 * - rx=false hides prescription-only items
 */
export async function searchMedicines({ search, category, pincode, inStock, rx, sort, page, limit }) {
  const match = { isActive: true };

  if (category) {
    const cat = await Category.findOne({ slug: category, isActive: true }).select('_id').lean();
    if (!cat) return pageResult([], 0, { page, limit });
    match.category = cat._id;
  }
  if (rx === false) match.requiresPrescription = false;

  let nameStarts;
  if (search) {
    const term = escapeRegex(search);
    const wordPrefix = new RegExp(`(^|[\\s\\-(+/])${term}`, 'i');
    nameStarts = new RegExp(`^${term}`, 'i');
    match.$or = [{ name: wordPrefix }, { genericName: wordPrefix }, { manufacturer: wordPrefix }, { tags: wordPrefix }];
  }

  if (inStock && pincode) {
    match._id = { $in: await inStockMedicineIds(pincode) };
  }

  const effectiveSort = sort === 'relevance' && !search ? 'popular' : sort;
  const pipeline = [
    { $match: match },
    {
      $addFields: {
        _discount: {
          $cond: [{ $gt: ['$mrp', 0] }, { $divide: [{ $subtract: ['$mrp', '$sellingPrice'] }, '$mrp'] }, 0],
        },
        // Name-starts-with matches rank above other matches.
        _relevance: nameStarts ? { $cond: [{ $regexMatch: { input: '$name', regex: nameStarts } }, 1, 0] } : 0,
      },
    },
    { $sort: SORTS[effectiveSort] },
    {
      $facet: {
        items: [
          { $skip: toSkip({ page, limit }) },
          { $limit: limit },
          { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'category', pipeline: [{ $project: { name: 1, slug: 1 } }] } },
          { $unwind: '$category' },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ];

  const [{ items, total }] = await Medicine.aggregate(pipeline);
  const availability = pincode ? await availabilityByMedicine(items.map((m) => m._id), pincode) : null;
  return pageResult(
    items.map((m) => serializeMedicine(m, availability?.get(String(m._id)))),
    total[0]?.n ?? 0,
    { page, limit }
  );
}

export async function popularMedicines({ limit, pincode }) {
  const meds = await Medicine.find({ isActive: true })
    .sort({ orderCount: -1, name: 1 })
    .limit(limit)
    .populate('category', CATEGORY_FIELDS)
    .lean();
  const availability = pincode ? await availabilityByMedicine(meds.map((m) => m._id), pincode) : null;
  return meds.map((m) => serializeMedicine(m, availability?.get(String(m._id))));
}

export async function getMedicine(slug, { pincode }) {
  const med = await Medicine.findOne({ slug, isActive: true }).populate('category', CATEGORY_FIELDS).lean();
  if (!med) throw ApiError.notFound('Medicine not found');
  const availability = pincode ? (await availabilityByMedicine([med._id], pincode)).get(String(med._id)) : undefined;
  return serializeMedicine(med, availability, { detail: true });
}

export async function listTemplates() {
  const templates = await Template.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .populate('items.medicine', 'sellingPrice mrp isActive')
    .lean();
  return templates.map((t) => serializeTemplate(t));
}

export async function getTemplate(slug, { pincode }) {
  const t = await Template.findOne({ slug, isActive: true })
    .populate({ path: 'items.medicine', populate: { path: 'category', select: CATEGORY_FIELDS } })
    .lean();
  if (!t) throw ApiError.notFound('Collection not found');
  const ids = t.items.filter((i) => i.medicine).map((i) => i.medicine._id);
  const availability = pincode ? await availabilityByMedicine(ids, pincode) : undefined;
  return serializeTemplate(t, { detail: true, availability });
}

/** Approved pharmacies serving the pincode (or all approved ones), online and best-rated first. */
export async function featuredPharmacies({ pincode, limit }) {
  const filter = { accountStatus: ACCOUNT_STATUS.APPROVED };
  if (pincode) filter.servicePincodes = pincode;
  const docs = await Pharmacy.find(filter).sort({ isOnline: -1, ratingAvg: -1, ratingCount: -1, name: 1 }).limit(limit).lean();
  return docs.map(serializePublicPharmacy);
}
