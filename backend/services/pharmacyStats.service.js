import mongoose from 'mongoose';
import { OFFER_OUTCOME, ORDER_STATUS as S } from '../constants/index.js';
import { Order } from '../models/index.js';

const IN_PROGRESS = [S.PHARMACY_ACCEPTED, S.PREPARING, S.PACKED, S.READY_FOR_PICKUP, S.RIDER_ASSIGNED, S.PICKED_UP, S.OUT_FOR_DELIVERY];
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Basic sales & profitability summary for one pharmacy over a date range (order creation date).
 * Revenue uses the catalog price the customer paid; cost uses the pharmacy's own
 * `pharmacyPrice` snapshotted at acceptance (internal only).
 */
export async function salesSummary(pharmacyId, { from, to }) {
  const pid = new mongoose.Types.ObjectId(String(pharmacyId));
  const range = { createdAt: { $gte: from, $lte: to } };

  const [byStatus, sales, top, offers] = await Promise.all([
    Order.aggregate([{ $match: { pharmacy: pid, ...range } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { pharmacy: pid, status: S.DELIVERED, ...range } },
      { $unwind: '$items' },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$items.lineTotal' },
          cost: { $sum: { $multiply: [{ $ifNull: ['$items.pharmacyUnitPrice', 0] }, '$items.quantity'] } },
          itemsSold: { $sum: '$items.quantity' },
          orders: { $addToSet: '$_id' },
        },
      },
    ]),
    Order.aggregate([
      { $match: { pharmacy: pid, status: S.DELIVERED, ...range } },
      { $unwind: '$items' },
      { $group: { _id: '$items.medicine', name: { $first: '$items.name' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
      { $sort: { quantity: -1, revenue: -1 } },
      { $limit: 5 },
    ]),
    Order.aggregate([
      { $match: { 'dispatch.attempts.pharmacy': pid, ...range } },
      { $unwind: '$dispatch.attempts' },
      { $match: { 'dispatch.attempts.pharmacy': pid, 'dispatch.attempts.outcome': { $nin: [OFFER_OUTCOME.SKIPPED, null] } } },
      { $group: { _id: '$dispatch.attempts.outcome', n: { $sum: 1 } } },
    ]),
  ]);

  const count = (statuses) => byStatus.filter((r) => statuses.includes(r._id)).reduce((s, r) => s + r.n, 0);
  const offerCount = (o) => offers.find((r) => r._id === o)?.n ?? 0;
  const s = sales[0];
  const revenue = round2(s?.revenue ?? 0);
  const cost = round2(s?.cost ?? 0);
  const completed = count([S.DELIVERED]);
  const offersReceived = offers.reduce((t, r) => t + r.n, 0);

  return {
    range: { from, to },
    orders: {
      total: byStatus.reduce((t, r) => t + r.n, 0),
      completed,
      inProgress: count(IN_PROGRESS),
      cancelled: count([S.CANCELLED]),
      returned: count([S.DELIVERY_FAILED, S.RETURNED_TO_PHARMACY]),
    },
    offers: {
      received: offersReceived,
      accepted: offerCount(OFFER_OUTCOME.ACCEPTED),
      rejected: offerCount(OFFER_OUTCOME.REJECTED),
      expired: offerCount(OFFER_OUTCOME.EXPIRED),
      released: offerCount(OFFER_OUTCOME.RELEASED),
      acceptanceRate: offersReceived ? round2(offerCount(OFFER_OUTCOME.ACCEPTED) / offersReceived) : null,
    },
    sales: {
      revenue,
      cost,
      grossMargin: round2(revenue - cost),
      marginPercent: revenue ? round2(((revenue - cost) / revenue) * 100) : null,
      itemsSold: s?.itemsSold ?? 0,
      averageOrderValue: completed ? round2(revenue / completed) : 0,
    },
    topMedicines: top.map((t) => ({ medicineId: String(t._id), name: t.name, quantity: t.quantity, revenue: round2(t.revenue) })),
  };
}
