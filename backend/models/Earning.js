import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** Rider earnings ledger. One entry per successfully completed delivery, nothing else. */
const earningSchema = new mongoose.Schema(
  {
    rider: { type: ObjectId, ref: 'Rider', required: true },
    delivery: { type: ObjectId, ref: 'Delivery', required: true },
    order: { type: ObjectId, ref: 'Order', required: true },
    orderNumber: String,
    amount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

earningSchema.index({ delivery: 1 }, { unique: true });
earningSchema.index({ rider: 1, createdAt: -1 });

export const Earning = mongoose.model('Earning', earningSchema);
