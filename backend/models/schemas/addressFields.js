import mongoose from 'mongoose';
import { INDIAN_MOBILE_REGEX, PINCODE_REGEX } from '../../constants/index.js';

/** Plain field definitions shared by the Address model and embedded address snapshots. */
export const addressFields = {
  fullName: { type: String, trim: true, maxlength: 80 },
  phone: { type: String, trim: true, match: [INDIAN_MOBILE_REGEX, 'Invalid mobile number'] },
  line1: { type: String, required: true, trim: true, maxlength: 160 },
  line2: { type: String, trim: true, maxlength: 160 },
  landmark: { type: String, trim: true, maxlength: 100 },
  city: { type: String, required: true, trim: true, maxlength: 60 },
  state: { type: String, required: true, trim: true, maxlength: 60 },
  pincode: { type: String, required: true, match: [PINCODE_REGEX, 'Invalid pincode'] },
};

/** Embedded, immutable copy of an address at the time of an order/delivery. */
export const addressSnapshotSchema = new mongoose.Schema(addressFields, { _id: false });
