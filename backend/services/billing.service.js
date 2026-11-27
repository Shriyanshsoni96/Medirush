import { business } from '../config/business.js';
import { Medicine } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { computeBill } from '../utils/pricing.js';
import { getOwnedAddress, toAddressSnapshot } from './address.service.js';
import { findFulfillingPharmacies, isPincodeServiceable } from './eligibility.service.js';

/** Machine-readable reasons a cart can't be checked out. Frontends map these to UI states. */
export const QUOTE_ISSUE = Object.freeze({
  NOT_SERVICEABLE: 'NOT_SERVICEABLE', // no approved pharmacy serves this pincode at all
  NO_PHARMACY_ONLINE: 'NO_PHARMACY_ONLINE', // serviceable, but none are online right now
  DISCONTINUED: 'DISCONTINUED', // item no longer sold
  OUT_OF_STOCK: 'OUT_OF_STOCK', // no eligible pharmacy has it
  INSUFFICIENT_QUANTITY: 'INSUFFICIENT_QUANTITY', // available, but not in the requested quantity
  NOT_AVAILABLE_TOGETHER: 'NOT_AVAILABLE_TOGETHER', // every item exists, but not at one pharmacy
});

export const RX_NOTICE =
  'This order contains prescription medicines. Keep a valid prescription ready — the rider will check it before handing over the order.';

/** Merges duplicate lines and enforces per-item / per-order limits. */
function normalizeItems(items) {
  const merged = new Map();
  for (const { medicineId, quantity } of items) {
    merged.set(medicineId, (merged.get(medicineId) ?? 0) + quantity);
  }
  const out = [...merged].map(([medicineId, quantity]) => ({ medicineId, quantity }));
  const tooMany = out.filter((i) => i.quantity > business.maxQtyPerItem);
  if (tooMany.length) {
    throw ApiError.validation(
      tooMany.map((i) => ({ field: `items.${i.medicineId}`, message: `Maximum ${business.maxQtyPerItem} per item` }))
    );
  }
  if (out.length > business.maxItemsPerOrder) {
    throw ApiError.validation([{ field: 'items', message: `Maximum ${business.maxItemsPerOrder} different items per order` }]);
  }
  return out;
}

const names = (lines) => {
  const n = lines.map((l) => l.name);
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} or ${n.at(-1)}`;
};

/**
 * Builds a server-priced quote for a cart. Never trusts client prices.
 * Used by POST /orders/quote and (Phase 2c) re-run inside order creation.
 *
 * @returns {{ quote: object, internal: { lines, pricing, address, pincode, pharmacies, fulfillable } }}
 */
export async function buildQuote(userId, { items, addressId, pincode: rawPincode }, { session } = {}) {
  const cart = normalizeItems(items);

  const address = addressId ? await getOwnedAddress(userId, addressId, { session }) : null;
  const pincode = address?.pincode ?? rawPincode;

  const meds = await Medicine.find({ _id: { $in: cart.map((i) => i.medicineId) } })
    .session(session ?? null)
    .lean();
  const medById = new Map(meds.map((m) => [String(m._id), m]));

  const issues = [];
  const activeCart = [];
  for (const item of cart) {
    const med = medById.get(item.medicineId);
    if (!med || !med.isActive) {
      issues.push({
        code: QUOTE_ISSUE.DISCONTINUED,
        medicineId: item.medicineId,
        name: med?.name,
        message: `${med?.name ?? 'An item in your cart'} is no longer available. Please remove it.`,
      });
    } else {
      activeCart.push({ ...item, med });
    }
  }

  const { lines: pricedLines, pricing } = computeBill(
    activeCart.map(({ med, quantity }) => ({
      medicine: med._id,
      name: med.name,
      packSize: med.packSize,
      unitMrp: med.mrp,
      unitPrice: med.sellingPrice,
      quantity,
      gstRate: med.gstRate,
      hsnCode: med.hsnCode,
      requiresPrescription: med.requiresPrescription,
    })),
    business
  );

  // ---- Fulfilment: can ONE eligible pharmacy supply the whole cart? ----
  const fulfil = await findFulfillingPharmacies(activeCart, pincode, { session });

  if (fulfil.eligibleCount === 0) {
    const serviceable = await isPincodeServiceable(pincode);
    issues.push(
      serviceable
        ? {
            code: QUOTE_ISSUE.NO_PHARMACY_ONLINE,
            message: 'Pharmacies near you are closed right now. Please try again a little later.',
          }
        : { code: QUOTE_ISSUE.NOT_SERVICEABLE, message: `MediRush doesn't deliver to ${pincode} yet.` }
    );
  } else {
    const lineIssues = [];
    for (const { medicineId, quantity, med } of activeCart) {
      const best = fulfil.perItem.get(medicineId) ?? 0;
      if (best === 0) {
        lineIssues.push({
          code: QUOTE_ISSUE.OUT_OF_STOCK,
          medicineId,
          name: med.name,
          requested: quantity,
          available: 0,
          message: `${med.name} isn't available near you right now.`,
        });
      } else if (best < quantity) {
        lineIssues.push({
          code: QUOTE_ISSUE.INSUFFICIENT_QUANTITY,
          medicineId,
          name: med.name,
          requested: quantity,
          available: best,
          message: `Only ${best} of ${med.name} available near you (you asked for ${quantity}).`,
        });
      }
    }
    issues.push(...lineIssues);

    if (lineIssues.length === 0 && activeCart.length > 0 && fulfil.pharmacies.length === 0) {
      // Every item exists nearby, just not all at one pharmacy. Suggest single removals that fix it.
      const eligibleIds = [...fulfil.matrix.keys()];
      const fixes = activeCart.filter((item) => {
        const rest = activeCart.filter((i) => i !== item);
        return eligibleIds.some((pid) => fulfil.canFulfil(pid, rest));
      });
      issues.push({
        code: QUOTE_ISSUE.NOT_AVAILABLE_TOGETHER,
        suggestRemove: fixes.map((f) => f.medicineId),
        message: fixes.length
          ? `No single pharmacy nearby has all these items together. Try removing ${names(fixes.map((f) => f.med))}.`
          : 'No single pharmacy nearby has all these items together. Try ordering them separately.',
      });
    }
  }

  const fulfillable = activeCart.length > 0 && issues.length === 0 && fulfil.pharmacies.length > 0;
  const issueByMed = new Map(issues.filter((i) => i.medicineId).map((i) => [i.medicineId, i.code]));
  const requiresPrescription = pricedLines.some((l) => l.requiresPrescription);

  const quote = {
    fulfillable,
    issues,
    items: pricedLines.map((l) => {
      const id = String(l.medicine);
      const med = medById.get(id);
      return {
        medicineId: id,
        name: l.name,
        slug: med.slug,
        packSize: l.packSize,
        image: med.images?.[0],
        unitMrp: l.unitMrp,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        lineMrp: l.lineMrp,
        lineTotal: l.lineTotal,
        requiresPrescription: l.requiresPrescription,
        availableQuantity: Math.min(fulfil.perItem.get(id) ?? 0, business.maxQtyPerItem),
        issue: issueByMed.get(id) ?? null,
      };
    }),
    pricing: {
      ...pricing,
      currency: business.currency,
      taxNote: 'GST included',
    },
    deliveryPincode: pincode,
    deliveryAddress: address ? { id: String(address._id), label: address.label, ...toAddressSnapshot(address) } : null,
    requiresPrescription,
    rxNotice: requiresPrescription ? RX_NOTICE : null,
  };

  return {
    quote,
    internal: {
      lines: pricedLines,
      pricing,
      address,
      pincode,
      pharmacies: fulfil.pharmacies,
      fulfillable,
      requiresPrescription,
    },
  };
}
