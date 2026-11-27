import mongoose from 'mongoose';

/**
 * A pharmacy's own stock of a master-catalog medicine. Separate from the catalog:
 * pharmacies never edit catalog data, only their stock/availability/internal price.
 */
const inventorySchema = new mongoose.Schema(
  {
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: 'Pharmacy', required: true },
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    isAvailable: { type: Boolean, default: true },
    lowStockThreshold: { type: Number, min: 0, default: 10 },
    /** Internal only (pharmacy profitability reports). Never sent to customers. */
    pharmacyPrice: { type: Number, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

inventorySchema.index({ pharmacy: 1, medicine: 1 }, { unique: true });
inventorySchema.index({ medicine: 1, isAvailable: 1, stock: 1 });

export const Inventory = mongoose.model('Inventory', inventorySchema);
