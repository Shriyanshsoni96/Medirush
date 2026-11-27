import mongoose from 'mongoose';
import { ACCOUNT_STATUS, PINCODE_REGEX, VEHICLE_TYPES } from '../constants/index.js';

const riderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicleType: { type: String, enum: VEHICLE_TYPES, required: true },
    vehicleNumber: { type: String, trim: true, uppercase: true, maxlength: 15 },
    drivingLicenseNumber: { type: String, trim: true, uppercase: true, maxlength: 20 },
    servicePincodes: {
      type: [{ type: String, match: [PINCODE_REGEX, 'Invalid pincode'] }],
      validate: [(v) => v.length > 0 && v.length <= 20, 'Provide 1–20 service pincodes'],
    },
    isOnline: { type: Boolean, default: false },

    accountStatus: { type: String, enum: Object.values(ACCOUNT_STATUS), default: ACCOUNT_STATUS.PENDING },
    statusReason: { type: String, trim: true, maxlength: 300 },
    statusUpdatedAt: Date,
    statusUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    /** Non-null while the rider has an active delivery. Claimed atomically (one at a time). */
    currentDelivery: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery', default: null },
    totalDeliveries: { type: Number, default: 0, min: 0 },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

riderSchema.index({ user: 1 }, { unique: true });
riderSchema.index({ accountStatus: 1, isOnline: 1, currentDelivery: 1, servicePincodes: 1 });

export const Rider = mongoose.model('Rider', riderSchema);
