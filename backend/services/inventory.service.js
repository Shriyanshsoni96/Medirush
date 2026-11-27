import mongoose from 'mongoose';
import { business } from '../config/business.js';
import { Inventory, Medicine } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, pageResult, toSkip } from '../utils/pagination.js';
import { searchMedicines } from './catalog.service.js';

/**
 * A pharmacy's own stock of master-catalog medicines. Pharmacies can never edit
 * catalog data (name, MRP, selling price); only their stock, availability, alert
 * threshold and internal `pharmacyPrice`. Every query is scoped by `pharmacy`.
 */

const oid = (id) => new mongoose.Types.ObjectId(String(id));

const serialize = (row, med) => {
  const m = med ?? row.medicine;
  return {
    id: String(row._id),
    medicine: {
      id: String(m._id),
      name: m.name,
      slug: m.slug,
      packSize: m.packSize,
      mrp: m.mrp,
      sellingPrice: m.sellingPrice,
      requiresPrescription: m.requiresPrescription,
      isActive: m.isActive,
    },
    stock: row.stock,
    isAvailable: row.isAvailable,
    lowStockThreshold: row.lowStockThreshold,
    isLowStock: row.stock <= row.lowStockThreshold,
    pharmacyPrice: row.pharmacyPrice ?? null,
    marginPerUnit: row.pharmacyPrice != null ? Math.round((m.sellingPrice - row.pharmacyPrice) * 100) / 100 : null,
    updatedAt: row.updatedAt,
  };
};

const FILTERS = {
  all: {},
  low: { $expr: { $lte: ['$stock', '$lowStockThreshold'] } },
  out: { stock: 0 },
  unavailable: { isAvailable: false },
};

export async function listInventory(pharmacyId, { search, filter, page, limit }) {
  const base = { pharmacy: oid(pharmacyId) };
  const pipeline = [
    { $match: { ...base, ...FILTERS[filter] } },
    { $lookup: { from: 'medicines', localField: 'medicine', foreignField: '_id', as: 'medicine' } },
    { $unwind: '$medicine' },
  ];
  if (search) pipeline.push({ $match: { 'medicine.name': new RegExp(escapeRegex(search), 'i') } });
  pipeline.push(
    { $sort: { 'medicine.name': 1 } },
    { $facet: { items: [{ $skip: toSkip({ page, limit }) }, { $limit: limit }], total: [{ $count: 'n' }] } }
  );

  const [[result], summaryRows] = await Promise.all([
    Inventory.aggregate(pipeline),
    Inventory.aggregate([
      { $match: base },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          low: { $sum: { $cond: [{ $lte: ['$stock', '$lowStockThreshold'] }, 1, 0] } },
          out: { $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] } },
          unavailable: { $sum: { $cond: ['$isAvailable', 0, 1] } },
        },
      },
    ]),
  ]);
  const page_ = pageResult(result.items.map((r) => serialize(r)), result.total[0]?.n ?? 0, { page, limit });
  const s = summaryRows[0] ?? { total: 0, low: 0, out: 0, unavailable: 0 };
  return { ...page_, summary: { total: s.total, lowStock: s.low, outOfStock: s.out, unavailable: s.unavailable } };
}

/** Master catalog search for the "add medicine" screen, flagging what this pharmacy already stocks. */
export async function searchCatalogForPharmacy(pharmacyId, { search, category, page, limit }) {
  const result = await searchMedicines({ search, category, sort: 'name', page, limit });
  const ids = result.items.map((m) => m.id);
  const owned = await Inventory.find({ pharmacy: pharmacyId, medicine: { $in: ids } }).select('medicine').lean();
  const ownedSet = new Set(owned.map((o) => String(o.medicine)));
  return { ...result, items: result.items.map((m) => ({ ...m, availability: undefined, inInventory: ownedSet.has(m.id) })) };
}

export async function addInventory(pharmacyId, { medicineId, stock, pharmacyPrice, lowStockThreshold, isAvailable }) {
  const med = await Medicine.findOne({ _id: medicineId, isActive: true }).lean();
  if (!med) throw ApiError.notFound('Medicine not found in the catalog');
  if (await Inventory.exists({ pharmacy: pharmacyId, medicine: medicineId })) {
    throw ApiError.conflict(`${med.name} is already in your inventory. Update it instead.`, 'ALREADY_IN_INVENTORY');
  }
  const row = await Inventory.create({
    pharmacy: pharmacyId,
    medicine: medicineId,
    stock,
    pharmacyPrice,
    lowStockThreshold: lowStockThreshold ?? business.defaultLowStockThreshold,
    isAvailable: isAvailable ?? true,
  });
  return serialize(row.toObject(), med);
}

/**
 * Updates a stock row. `stock` sets an absolute count (stock-take); `adjustBy` applies an
 * atomic delta (e.g. +24 new delivery) and can never drive stock below zero, so it is safe
 * to use while orders are being accepted concurrently.
 */
export async function updateInventory(pharmacyId, id, { stock, adjustBy, pharmacyPrice, lowStockThreshold, isAvailable }) {
  const filter = { _id: id, pharmacy: pharmacyId };
  const update = { $set: {} };
  if (stock !== undefined) update.$set.stock = stock;
  if (pharmacyPrice !== undefined) update.$set.pharmacyPrice = pharmacyPrice;
  if (lowStockThreshold !== undefined) update.$set.lowStockThreshold = lowStockThreshold;
  if (isAvailable !== undefined) update.$set.isAvailable = isAvailable;
  if (adjustBy !== undefined) {
    update.$inc = { stock: adjustBy };
    if (adjustBy < 0) filter.stock = { $gte: -adjustBy };
  }
  if (Object.keys(update.$set).length === 0) delete update.$set;

  const row = await Inventory.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true })
    .populate('medicine')
    .lean();
  if (!row) {
    if (adjustBy < 0 && (await Inventory.exists({ _id: id, pharmacy: pharmacyId }))) {
      throw ApiError.conflict('Not enough stock to remove that many', 'INSUFFICIENT_STOCK');
    }
    throw ApiError.notFound('Inventory item not found');
  }
  return serialize(row);
}
