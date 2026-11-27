import { business } from '../config/business.js';
import { ACCOUNT_STATUS } from '../constants/index.js';
import { Inventory, Pharmacy } from '../models/index.js';

/**
 * "Eligible" pharmacy for a pincode = APPROVED + online + lists the pincode.
 * This is the single definition used by catalog availability, the billing quote
 * and (Phase 2c) dispatch, so all three always agree.
 */
export const eligiblePharmacyFilter = (pincode) => ({
  accountStatus: ACCOUNT_STATUS.APPROVED,
  isOnline: true,
  servicePincodes: pincode,
});

export async function findEligiblePharmacies(pincode, { session } = {}) {
  return Pharmacy.find(eligiblePharmacyFilter(pincode)).session(session ?? null).lean();
}

/** True if ANY approved pharmacy serves the pincode (online or not) — "do we deliver here?". */
export async function isPincodeServiceable(pincode) {
  return Boolean(await Pharmacy.exists({ accountStatus: ACCOUNT_STATUS.APPROVED, servicePincodes: pincode }));
}

/** Set of all pincodes served by approved pharmacies (for address badges). */
export async function serviceablePincodes() {
  const pins = await Pharmacy.distinct('servicePincodes', { accountStatus: ACCOUNT_STATUS.APPROVED });
  return new Set(pins);
}

/**
 * Stock rows of the given medicines at the given pharmacies (available, stock > 0).
 * @returns Map<pharmacyId, Map<medicineId, stock>>
 */
async function stockMatrix(pharmacyIds, medicineIds, session) {
  const rows = await Inventory.find({
    pharmacy: { $in: pharmacyIds },
    medicine: { $in: medicineIds },
    isAvailable: true,
    stock: { $gt: 0 },
  })
    .select('pharmacy medicine stock')
    .session(session ?? null)
    .lean();

  const matrix = new Map();
  for (const r of rows) {
    const p = String(r.pharmacy);
    if (!matrix.has(p)) matrix.set(p, new Map());
    matrix.get(p).set(String(r.medicine), r.stock);
  }
  return matrix;
}

/**
 * Per-medicine availability near a pincode. Because orders are never split,
 * the meaningful number is the largest stock held by ONE eligible pharmacy,
 * capped at the per-item order limit.
 *
 * @returns Map<medicineId, { inStock: boolean, maxQuantity: number }>
 */
export async function availabilityByMedicine(medicineIds, pincode) {
  const result = new Map(medicineIds.map((id) => [String(id), { inStock: false, maxQuantity: 0 }]));
  if (!pincode || medicineIds.length === 0) return result;

  const pharmacies = await findEligiblePharmacies(pincode);
  if (pharmacies.length === 0) return result;

  const matrix = await stockMatrix(
    pharmacies.map((p) => p._id),
    medicineIds,
  );
  for (const stocks of matrix.values()) {
    for (const [medId, stock] of stocks) {
      const cur = result.get(medId);
      if (cur && stock > cur.maxQuantity) cur.maxQuantity = stock;
    }
  }
  for (const v of result.values()) {
    v.inStock = v.maxQuantity > 0;
    v.maxQuantity = Math.min(v.maxQuantity, business.maxQtyPerItem);
  }
  return result;
}

/** Medicine ids that at least one eligible pharmacy near `pincode` has in stock. */
export async function inStockMedicineIds(pincode) {
  const pharmacies = await findEligiblePharmacies(pincode);
  if (pharmacies.length === 0) return [];
  return Inventory.distinct('medicine', {
    pharmacy: { $in: pharmacies.map((p) => p._id) },
    isAvailable: true,
    stock: { $gt: 0 },
  });
}

/**
 * Core fulfilment check: which eligible pharmacies can supply EVERY item in full?
 *
 * @param {Array<{ medicineId: string, quantity: number }>} items
 * @returns {{
 *   pharmacies: object[],                 // eligible pharmacies that can fulfil the whole cart
 *   eligibleCount: number,                // eligible pharmacies near the pincode at all
 *   perItem: Map<medicineId, number>,     // best single-pharmacy stock per item
 *   matrix: Map<pharmacyId, Map<medicineId, stock>>,
 * }}
 */
export async function findFulfillingPharmacies(items, pincode, { session } = {}) {
  const eligible = await findEligiblePharmacies(pincode, { session });
  const perItem = new Map(items.map((i) => [String(i.medicineId), 0]));
  if (eligible.length === 0) return { pharmacies: [], eligibleCount: 0, perItem, matrix: new Map() };

  const matrix = await stockMatrix(
    eligible.map((p) => p._id),
    items.map((i) => i.medicineId),
    session,
  );

  for (const stocks of matrix.values()) {
    for (const [medId, stock] of stocks) {
      if (perItem.has(medId) && stock > perItem.get(medId)) perItem.set(medId, stock);
    }
  }

  const canFulfil = (pharmacyId, subset) => {
    const stocks = matrix.get(String(pharmacyId));
    return Boolean(stocks) && subset.every((i) => (stocks.get(String(i.medicineId)) ?? 0) >= i.quantity);
  };

  return {
    pharmacies: eligible.filter((p) => canFulfil(p._id, items)),
    eligibleCount: eligible.length,
    perItem,
    matrix,
    canFulfil,
  };
}
