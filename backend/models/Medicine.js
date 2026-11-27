import mongoose from 'mongoose';
import { GST_RATES, MEDICINE_FORMS } from '../constants/index.js';

/** Master catalog entry. Admin-controlled; customers always pay `sellingPrice` (GST-inclusive). */
const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 140 },
    genericName: { type: String, trim: true, maxlength: 200 },
    manufacturer: { type: String, trim: true, maxlength: 100 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    description: { type: String, trim: true, maxlength: 2000 },
    form: { type: String, enum: MEDICINE_FORMS, default: 'OTHER' },
    packSize: { type: String, required: true, trim: true, maxlength: 60 },

    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator(v) {
          // `this` is the document on save; skip on query updates (service validates there).
          return typeof this?.mrp !== 'number' || v <= this.mrp;
        },
        message: 'Selling price cannot exceed MRP',
      },
    },
    gstRate: { type: Number, enum: GST_RATES, default: 12 },
    hsnCode: { type: String, trim: true, maxlength: 10 },

    requiresPrescription: { type: Boolean, default: false },
    images: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true, lowercase: true }],
    isActive: { type: Boolean, default: true },

    /** Incremented on successful delivery; powers "popular medicines". */
    orderCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

medicineSchema.virtual('discountPercent').get(function discountPercent() {
  if (!this.mrp || this.sellingPrice >= this.mrp) return 0;
  return Math.round(((this.mrp - this.sellingPrice) / this.mrp) * 100);
});

medicineSchema.index({ slug: 1 }, { unique: true });
medicineSchema.index(
  { name: 'text', genericName: 'text', manufacturer: 'text', tags: 'text' },
  { weights: { name: 10, genericName: 5, tags: 3, manufacturer: 1 }, name: 'medicine_text' }
);
medicineSchema.index({ category: 1, isActive: 1 });
medicineSchema.index({ isActive: 1, orderCount: -1 });

export const Medicine = mongoose.model('Medicine', medicineSchema);
