import mongoose from 'mongoose';
import { OFFER_OUTCOME, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { addressSnapshotSchema } from './schemas/addressFields.js';

const { ObjectId } = mongoose.Schema.Types;

const orderItemSchema = new mongoose.Schema(
  {
    medicine: { type: ObjectId, ref: 'Medicine', required: true },
    name: { type: String, required: true },
    packSize: String,
    unitMrp: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineMrp: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    // Tax info kept for future invoice generation (prices are GST-inclusive).
    gstRate: Number,
    hsnCode: String,
    requiresPrescription: { type: Boolean, default: false },
    /** Set on pharmacy acceptance. Pharmacy-only field (internal profitability). */
    pharmacyUnitPrice: { type: Number, min: 0 },
  },
  { _id: false }
);

const statusEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(ORDER_STATUS), required: true },
    at: { type: Date, default: Date.now },
    byRole: { type: String, enum: [...Object.values(ROLES), 'SYSTEM'] },
    byUser: { type: ObjectId, ref: 'User' },
    note: String,
  },
  { _id: false }
);

const offerAttemptSchema = new mongoose.Schema(
  {
    pharmacy: { type: ObjectId, ref: 'Pharmacy', required: true },
    offeredAt: Date,
    respondedAt: Date,
    outcome: { type: String, enum: Object.values(OFFER_OUTCOME) },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true },
    customer: { type: ObjectId, ref: 'User', required: true },

    items: {
      type: [orderItemSchema],
      validate: [(v) => v.length > 0, 'Order must contain at least one item'],
    },

    pricing: {
      subtotalMrp: { type: Number, required: true },
      itemDiscount: { type: Number, required: true },
      subtotal: { type: Number, required: true },
      deliveryFee: { type: Number, required: true },
      deliveryFeeWaived: { type: Boolean, default: false },
      totalSavings: { type: Number, required: true },
      grandTotal: { type: Number, required: true },
      taxInclusive: { type: Boolean, default: true },
      /** Snapshot of business config used to compute this bill. */
      config: {
        deliveryFee: Number,
        freeDeliveryAbove: Number,
      },
    },

    deliveryAddress: { type: addressSnapshotSchema, required: true },
    deliveryPincode: { type: String, required: true },

    payment: {
      method: { type: String, enum: Object.values(PAYMENT_METHOD), required: true },
      status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.PENDING },
      isDemo: { type: Boolean, default: true },
      demoTxnRef: String,
      authorizedAt: Date,
      paidAt: Date,
      failedAt: Date,
      voidedAt: Date,
      refundedAt: Date,
    },
    paymentExpiresAt: Date,

    status: { type: String, enum: Object.values(ORDER_STATUS), required: true },
    statusHistory: [statusEventSchema],

    dispatch: {
      queue: [{ type: ObjectId, ref: 'Pharmacy' }],
      /** Incremented every time the current offer changes; guards against double-advance races. */
      offerSeq: { type: Number, default: 0 },
      currentOffer: {
        pharmacy: { type: ObjectId, ref: 'Pharmacy' },
        offeredAt: Date,
        expiresAt: Date,
      },
      attempts: [offerAttemptSchema],
    },

    pharmacy: { type: ObjectId, ref: 'Pharmacy', default: null },
    acceptedAt: Date,
    delivery: { type: ObjectId, ref: 'Delivery', default: null },

    requiresPrescription: { type: Boolean, default: false },

    /** 4-digit code the customer gives the rider. Never selected by default; never sent to riders. */
    deliveryCode: { type: String, select: false },
    deliveryCodeAttempts: { type: Number, default: 0 },

    cancellation: {
      byRole: { type: String, enum: [...Object.values(ROLES), 'SYSTEM'] },
      byUser: { type: ObjectId, ref: 'User' },
      reason: String,
      at: Date,
    },

    isReviewed: { type: Boolean, default: false },
    deliveredAt: Date,
  },
  { timestamps: true, versionKey: false }
);

orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ status: 1, 'dispatch.currentOffer.pharmacy': 1 });
orderSchema.index({ status: 1, 'dispatch.currentOffer.expiresAt': 1 });
orderSchema.index({ pharmacy: 1, status: 1, createdAt: -1 });
orderSchema.index({ status: 1, paymentExpiresAt: 1 });

export const Order = mongoose.model('Order', orderSchema);
