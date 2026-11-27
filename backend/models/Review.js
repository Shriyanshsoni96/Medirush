import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const stars = { type: Number, min: 1, max: 5 };

const reviewSchema = new mongoose.Schema(
  {
    order: { type: ObjectId, ref: 'Order', required: true },
    customer: { type: ObjectId, ref: 'User', required: true },
    pharmacy: { type: ObjectId, ref: 'Pharmacy', required: true },
    rider: { type: ObjectId, ref: 'Rider' },
    rating: { ...stars, required: true },
    pharmacyRating: stars,
    riderRating: stars,
    comment: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true, versionKey: false }
);

reviewSchema.index({ order: 1 }, { unique: true }); // one review per order
reviewSchema.index({ pharmacy: 1, createdAt: -1 });
reviewSchema.index({ rider: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
