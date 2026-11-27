import { DELIVERY_STATUS as D } from '../constants/index.js';

/**
 * Rider-facing delivery DTO. NEVER includes the customer's delivery code.
 * Before a rider accepts, the drop location is shown only as an area; the full
 * address and customer phone are revealed once the delivery is theirs.
 */

/** The one big button the rider app shows next. */
const NEXT_ACTION = {
  [D.SEARCHING]: { action: 'ACCEPT', label: 'Accept delivery' },
  [D.ACCEPTED]: { action: 'AT_PHARMACY', label: 'I have reached the pharmacy' },
  [D.AT_PHARMACY]: { action: 'PICKED_UP', label: 'Confirm parcel pickup' },
  [D.PICKED_UP]: { action: 'IN_TRANSIT', label: 'Start delivery' },
  [D.IN_TRANSIT]: { action: 'ARRIVED', label: 'I have reached the customer' },
  [D.ARRIVED]: { action: 'COMPLETE', label: 'Enter delivery code' },
};

export function serializeRiderDelivery(d, { assigned }) {
  const drop = d.dropAddress ?? {};
  return {
    id: String(d._id),
    orderNumber: d.orderNumber,
    status: d.status,
    nextAction: assigned ? (NEXT_ACTION[d.status] ?? null) : NEXT_ACTION[D.SEARCHING],
    pickup: {
      pharmacyName: d.pharmacyName,
      phone: assigned ? d.pharmacyPhone : undefined,
      address: d.pickupAddress,
    },
    drop: assigned
      ? { customerName: d.customerName, phone: d.customerPhone, address: drop }
      : { area: [drop.landmark, drop.city].filter(Boolean).join(', '), pincode: drop.pincode },
    itemCount: d.itemCount,
    codAmount: d.codAmount,
    collectCash: d.codAmount > 0,
    riderFee: d.riderFee,
    requiresPrescription: d.requiresPrescription,
    rxNotice: d.requiresPrescription
      ? 'Prescription required: check the customer’s valid prescription before handing over.'
      : null,
    failureReason: d.failureReason,
    timestamps: {
      requestedAt: d.createdAt,
      acceptedAt: d.acceptedAt,
      atPharmacyAt: d.atPharmacyAt,
      pickedUpAt: d.pickedUpAt,
      inTransitAt: d.inTransitAt,
      arrivedAt: d.arrivedAt,
      deliveredAt: d.deliveredAt,
      failedAt: d.failedAt,
    },
  };
}
