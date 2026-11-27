import mongoose from 'mongoose';

/** Atomic sequences, e.g. { _id: 'order-261127', seq: 42 } → MR-261127-00042. */
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

counterSchema.statics.next = async function next(key, session) {
  const doc = await this.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session }
  );
  return doc.seq;
};

export const Counter = mongoose.model('Counter', counterSchema);
