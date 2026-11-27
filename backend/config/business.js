import { env } from './env.js';

/**
 * Every configurable business value lives here. Services must read from this
 * object instead of hardcoding numbers. Orders snapshot the values they used,
 * so changing a value never rewrites history.
 */
export const business = Object.freeze({
  currency: 'INR',
  pricesIncludeGst: true,

  deliveryFee: env.DELIVERY_FEE,
  /** Delivery is free when the selling-price subtotal is strictly greater than this. */
  freeDeliveryAbove: env.FREE_DELIVERY_ABOVE,

  pharmacyOfferTtlMin: env.PHARMACY_OFFER_TTL_MIN,
  maxPharmacyAttempts: env.MAX_PHARMACY_ATTEMPTS,
  paymentPendingTtlMin: env.PAYMENT_PENDING_TTL_MIN,

  riderEarningPerDelivery: env.RIDER_EARNING_PER_DELIVERY,
  deliveryCodeMaxAttempts: env.DELIVERY_CODE_MAX_ATTEMPTS,

  defaultLowStockThreshold: env.DEFAULT_LOW_STOCK_THRESHOLD,
  maxQtyPerItem: env.MAX_QTY_PER_ITEM,
  maxItemsPerOrder: 30,
  maxAddressesPerCustomer: 10,

  jobIntervalSec: env.JOB_INTERVAL_SEC,
});

/** The subset that is safe to expose to frontends via GET /config/public. */
export const publicBusinessConfig = () => ({
  currency: business.currency,
  pricesIncludeGst: business.pricesIncludeGst,
  deliveryFee: business.deliveryFee,
  freeDeliveryAbove: business.freeDeliveryAbove,
  maxQtyPerItem: business.maxQtyPerItem,
  pharmacyOfferTtlMin: business.pharmacyOfferTtlMin,
});
