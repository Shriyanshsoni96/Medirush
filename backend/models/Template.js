import mongoose from 'mongoose';

/** Shopping collection (e.g. "First Aid Essentials"). Not a prescription or recommendation. */
const templateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 400 },
    image: { type: String, trim: true },
    items: [
      {
        _id: false,
        medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
        quantity: { type: Number, required: true, min: 1, default: 1 },
      },
    ],
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

templateSchema.index({ slug: 1 }, { unique: true });

export const Template = mongoose.model('Template', templateSchema);
