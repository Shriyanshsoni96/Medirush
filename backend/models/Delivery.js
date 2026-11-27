import mongoose from 'mongoose';
import { ACTIVE_DELIVERY_STATUSES, DELIVERY_FAILURE_REASON, DELIVERY_STATUS } from '../constants/index.js';
import { addressSnapshotSchema } from './schemas/addressFields.js';

const { ObjectId } = mongoose.Schema.Types;

const deliverySchema = new mongoose.Schema(
  {
    order: { type: ObjectId, ref: 'Order', required: true },
    orderNumber: { type: String, required: true },
    pharmacy: { type: ObjectId, ref: 'Pharmacy', required: true },
    customer: { type: ObjectId, ref: 'User', required: true },
    rider: { type: ObjectId, ref: 'Rider', default: null },

    status: { type: String, enum: Object.values(DELIVERY_STATUS), default: DELIVERY_STATUS.SEARCHING },
    /** True while a rider holds this delivery. Backed by a unique partial index on `rider`. */
    isActive: { type: Boolean, default: false },

    pickupAddress: { type: addressSnapshotSchema, required: true },
    pickupPincode: { type: String, required: true },
    pharmacyName: String,
    pharmacyPhone: String,
    dropAddress: { type: addressSnapshotSchema, required: true },
    customerName: String,
    customerPhone: String,

    itemCount: Number,
    requiresPrescription: { type: Boolean, default: false },
    rxVerified: { type: Boolean, default: false },
    codAmount: { type: Number, default: 0 },
    cashCollected: { type: Boolean, default: false },
    /** Snapshot of the configured flat earning; credited to the rider only on success. */
    riderFee: { type: Number, required: true },

    rejectedBy: [{ type: ObjectId, ref: 'Rider' }],
    failureReason: { type: String, enum: Object.values(DELIVERY_FAILURE_REASON) },
    failureNote: String,

    acceptedAt: Date,
    atPharmacyAt: Date,
    pickedUpAt: Date,
    inTransitAt: Date,
    arrivedAt: Date,
    deliveredAt: Date,
    failedAt: Date,
    returnedAt: Date,
    cancelledAt: Date,
  },
  { timestamps: true, versionKey: false }
);

deliverySchema.pre('validate', function syncIsActive() {
  this.isActive = Boolean(this.rider) && ACTIVE_DELIVERY_STATUSES.includes(this.status);
});

deliverySchema.index({ order: 1 }, { unique: true });
deliverySchema.index({ status: 1, pickupPincode: 1, createdAt: 1 });
deliverySchema.index({ rider: 1, status: 1, updatedAt: -1 });
// DB-level guarantee: a rider can hold at most one active delivery.
deliverySchema.index(
  { rider: 1 },
  { unique: true, partialFilterExpression: { isActive: true }, name: 'one_active_delivery_per_rider' }
);

export const Delivery = mongoose.model('Delivery', deliverySchema);
