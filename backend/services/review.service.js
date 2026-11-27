import { ORDER_STATUS as S } from '../constants/index.js';
import { Delivery, Medicine, Order, Pharmacy, Review, Rider } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransaction } from '../utils/withTransaction.js';
import { business } from '../config/business.js';

/** Atomic running-average update (single pipeline update, no read-modify-write race). */
const bumpRating = (Model, id, stars, session) =>
  Model.updateOne(
    { _id: id },
    [
      {
        $set: {
          ratingAvg: {
            $round: [
              { $divide: [{ $add: [{ $multiply: ['$ratingAvg', '$ratingCount'] }, stars] }, { $add: ['$ratingCount', 1] }] },
              2,
            ],
          },
          ratingCount: { $add: ['$ratingCount', 1] },
        },
      },
    ],
    { session, updatePipeline: true }
  );

export const serializeReview = (r) =>
  r && {
    id: String(r._id),
    rating: r.rating,
    pharmacyRating: r.pharmacyRating ?? null,
    riderRating: r.riderRating ?? null,
    comment: r.comment ?? null,
    createdAt: r.createdAt,
  };

/**
 * One review per DELIVERED order. The order's `isReviewed` flag is flipped with a guarded
 * write and the review has a unique index on `order`, so double submits can't create two.
 */
export async function createReview(customerId, orderId, input) {
  return withTransaction(async (session) => {
    const order = await Order.findOne({ _id: orderId, customer: customerId }).session(session).lean();
    if (!order) throw ApiError.notFound('Order not found');
    if (order.status !== S.DELIVERED) throw ApiError.conflict('You can review an order once it is delivered', 'NOT_DELIVERED');

    const flip = await Order.updateOne(
      { _id: orderId, status: S.DELIVERED, isReviewed: false },
      { $set: { isReviewed: true } },
      { session }
    );
    if (flip.modifiedCount !== 1) throw ApiError.conflict('You have already reviewed this order', 'ALREADY_REVIEWED');

    const delivery = order.delivery ? await Delivery.findById(order.delivery).select('rider').session(session).lean() : null;
    const riderId = delivery?.rider ?? undefined;
    if (input.riderRating && !riderId) throw ApiError.badRequest('This order has no rider to rate');

    const [review] = await Review.create(
      [{ order: orderId, customer: customerId, pharmacy: order.pharmacy, rider: riderId, ...input }],
      { session }
    );
    if (input.pharmacyRating) await bumpRating(Pharmacy, order.pharmacy, input.pharmacyRating, session);
    if (input.riderRating) await bumpRating(Rider, riderId, input.riderRating, session);
    return serializeReview(review.toObject());
  });
}

export async function getReviewForOrder(orderId) {
  return serializeReview(await Review.findOne({ order: orderId }).lean());
}

/**
 * Rebuilds a cart from a past order at TODAY's prices. Discontinued items are listed
 * separately; quantities are capped at the per-item limit. The app then calls /orders/quote
 * for live availability and the bill.
 */
export async function reorder(customerId, orderId) {
  const order = await Order.findOne({ _id: orderId, customer: customerId }).lean();
  if (!order) throw ApiError.notFound('Order not found');

  const meds = await Medicine.find({ _id: { $in: order.items.map((i) => i.medicine) } }).lean();
  const byId = new Map(meds.map((m) => [String(m._id), m]));

  const items = [];
  const unavailable = [];
  for (const i of order.items) {
    const m = byId.get(String(i.medicine));
    if (!m || !m.isActive) {
      unavailable.push({ medicineId: String(i.medicine), name: i.name, reason: 'No longer sold' });
      continue;
    }
    items.push({
      medicineId: String(m._id),
      name: m.name,
      slug: m.slug,
      packSize: m.packSize,
      quantity: Math.min(i.quantity, business.maxQtyPerItem),
      unitPrice: m.sellingPrice,
      unitMrp: m.mrp,
      previousUnitPrice: i.unitPrice,
      priceChanged: m.sellingPrice !== i.unitPrice,
      requiresPrescription: m.requiresPrescription,
    });
  }
  return { fromOrder: order.orderNumber, items, unavailable };
}
