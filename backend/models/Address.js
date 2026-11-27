import mongoose from 'mongoose';
import { addressFields } from './schemas/addressFields.js';

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    label: { type: String, trim: true, maxlength: 30, default: 'Home' },
    ...addressFields,
    fullName: { ...addressFields.fullName, required: true },
    phone: { ...addressFields.phone, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

addressSchema.index({ user: 1, isDefault: -1 });

export const Address = mongoose.model('Address', addressSchema);
