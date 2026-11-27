import mongoose from 'mongoose';
import { ACCOUNT_STATUS, INDIAN_MOBILE_REGEX, PINCODE_REGEX } from '../constants/index.js';
import { addressSnapshotSchema } from './schemas/addressFields.js';

const pharmacySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    licenseNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 15 },
    phone: { type: String, required: true, match: [INDIAN_MOBILE_REGEX, 'Invalid mobile number'] },
    address: { type: addressSnapshotSchema, required: true },
    servicePincodes: {
      type: [{ type: String, match: [PINCODE_REGEX, 'Invalid pincode'] }],
      validate: [(v) => v.length > 0 && v.length <= 20, 'Provide 1–20 service pincodes'],
    },
    isOnline: { type: Boolean, default: false },

    accountStatus: { type: String, enum: Object.values(ACCOUNT_STATUS), default: ACCOUNT_STATUS.PENDING },
    statusReason: { type: String, trim: true, maxlength: 300 },
    statusUpdatedAt: Date,
    statusUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    lastOfferedAt: Date,

    /** Reserved for future geo dispatch ($near). Not used in v1. */
    location: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
  },
  { timestamps: true, versionKey: false }
);

pharmacySchema.index({ owner: 1 }, { unique: true });
pharmacySchema.index({ licenseNumber: 1 }, { unique: true });
pharmacySchema.index({ accountStatus: 1, isOnline: 1, servicePincodes: 1 });

export const Pharmacy = mongoose.model('Pharmacy', pharmacySchema);
