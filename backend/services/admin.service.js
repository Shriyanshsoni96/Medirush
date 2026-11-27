/**
 * Admin interventions (used via Postman in v1; no admin UI yet).
 * Everything reuses the same guarded, transactional primitives as the apps.
 */
import { DELIVERY_STATUS as D, NOTIFICATION_TYPES, ORDER_STATUS as S, ROLES } from '../constants/index.js';
import { CANCEL_REASON } from '../constants/statusLabels.js';
import { Category, Delivery, Medicine, Order, Pharmacy, Rider, Template } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { assertTransition, historyEntry } from '../utils/orderStateMachine.js';
import { escapeRegex, pageResult, toSkip } from '../utils/pagination.js';
import { withTransaction } from '../utils/withTransaction.js';
import { serializeRiderDelivery } from '../serializers/delivery.serializer.js';
import { notify } from './notification.service.js';
import { cancelOrderTx } from './orderLifecycle.service.js';
import { claimDelivery } from './rider.service.js';

const ADMIN = ROLES.ADMIN;

/* -------------------------------- Orders -------------------------------- */

const adminOrderDto = (o) => ({
  id: String(o._id),
  orderNumber: o.orderNumber,
  status: o.status,
  payment: o.payment,
  grandTotal: o.pricing.grandTotal,
  customer: o.customer,
  pharmacy: o.pharmacy,
  delivery: o.delivery,
  deliveryPincode: o.deliveryPincode,
  dispatch: {
    currentOffer: o.dispatch?.currentOffer,
    attempts: o.dispatch?.attempts,
  },
  deliveryCodeAttempts: o.deliveryCodeAttempts,
  cancellation: o.cancellation,
  createdAt: o.createdAt,
  updatedAt: o.updatedAt,
});

export async function listOrders({ status, search, page, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (search) filter.orderNumber = new RegExp(escapeRegex(search), 'i');
  const [rows, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(toSkip({ page, limit })).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return pageResult(rows.map(adminOrderDto), total, { page, limit });
}

/**
 * Exceptional cancellation at any stage before pickup. Restocks if a pharmacy had accepted,
 * refunds/voids the payment, cancels the delivery request and frees the rider.
 */
export async function cancelOrder(orderId, adminId, { reason }) {
  await withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session).lean();
    if (!order) throw ApiError.notFound('Order not found');
    assertTransition(order.status, S.CANCELLED, ADMIN);

    if (order.delivery) {
      const delivery = await Delivery.findOneAndUpdate(
        { _id: order.delivery, status: { $in: [D.SEARCHING, D.ACCEPTED, D.AT_PHARMACY] } },
        { $set: { status: D.CANCELLED, isActive: false, cancelledAt: new Date() } },
        { session }
      ).lean();
      if (delivery?.rider) {
        await Rider.updateOne({ _id: delivery.rider, currentDelivery: delivery._id }, { $set: { currentDelivery: null } }, { session });
      }
    }

    await cancelOrderTx(order, { actor: ADMIN, userId: adminId, reason: CANCEL_REASON.ADMIN, note: reason }, session);

    if (order.pharmacy) {
      const pharmacy = await Pharmacy.findById(order.pharmacy).select('owner').session(session).lean();
      await notify(
        {
          user: pharmacy.owner,
          type: NOTIFICATION_TYPES.ORDER_UPDATE,
          title: `Order ${order.orderNumber} cancelled by MediRush`,
          message: `Reason: ${reason}. Reserved stock has been returned to your inventory.`,
          order: order._id,
        },
        session
      );
    }
  });
  return adminOrderDto(await Order.findById(orderId).lean());
}

/** Resets the wrong-code counter after support verifies the customer. */
export async function unlockDeliveryCode(orderId) {
  const o = await Order.findByIdAndUpdate(orderId, { deliveryCodeAttempts: 0 }, { returnDocument: 'after' }).lean();
  if (!o) throw ApiError.notFound('Order not found');
  return { orderNumber: o.orderNumber, deliveryCodeAttempts: 0 };
}

/* ------------------------------ Deliveries ------------------------------ */

export async function listDeliveries({ status, page, limit }) {
  const filter = status ? { status } : {};
  const [rows, total] = await Promise.all([
    Delivery.find(filter).sort({ createdAt: 1 }).skip(toSkip({ page, limit })).limit(limit).lean(),
    Delivery.countDocuments(filter),
  ]);
  return pageResult(
    rows.map((d) => ({ ...serializeRiderDelivery(d, { assigned: true }), rider: d.rider })),
    total,
    { page, limit }
  );
}

/** Manually assigns an approved, free rider (they need not be online). */
export async function assignRider(deliveryId, riderId, adminId) {
  const d = await claimDelivery(deliveryId, riderId, { actor: ADMIN, userId: adminId, requireOnline: false });
  return { ...serializeRiderDelivery(d, { assigned: true }), rider: d.rider };
}

/** Takes a delivery away from a rider before pickup and re-opens it for others. */
export async function unassignRider(deliveryId, adminId) {
  const d = await withTransaction(async (session) => {
    const current = await Delivery.findById(deliveryId).session(session).lean();
    if (!current) throw ApiError.notFound('Delivery not found');
    if (![D.ACCEPTED, D.AT_PHARMACY].includes(current.status)) {
      throw ApiError.conflict('Only deliveries not yet picked up can be reassigned', 'CANNOT_UNASSIGN');
    }
    const reopened = await Delivery.findOneAndUpdate(
      { _id: deliveryId, status: current.status, rider: current.rider },
      {
        $set: { status: D.SEARCHING, rider: null, isActive: false },
        $unset: { acceptedAt: 1, atPharmacyAt: 1 },
        $addToSet: { rejectedBy: current.rider },
      },
      { session, returnDocument: 'after' }
    ).lean();
    if (!reopened) throw ApiError.conflict('Delivery changed, please refresh', 'DELIVERY_CHANGED');
    await Rider.updateOne({ _id: current.rider, currentDelivery: deliveryId }, { $set: { currentDelivery: null } }, { session });

    assertTransition(S.RIDER_ASSIGNED, S.READY_FOR_PICKUP, ADMIN);
    const res = await Order.updateOne(
      { _id: current.order, status: S.RIDER_ASSIGNED },
      { $set: { status: S.READY_FOR_PICKUP }, $push: { statusHistory: historyEntry(S.READY_FOR_PICKUP, ADMIN, { userId: adminId, note: 'Rider reassigned' }) } },
      { session }
    );
    if (res.modifiedCount !== 1) throw ApiError.conflict('Order changed, please refresh', 'ORDER_CHANGED');
    return reopened;
  });
  return serializeRiderDelivery(d, { assigned: true });
}

/* ------------------------------- Catalog ------------------------------- */

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

async function resolveCategory(slugOrId) {
  if (!slugOrId) return undefined;
  const cat = await Category.findOne({ $or: [{ slug: slugOrId }, ...(slugOrId.match(/^[a-f0-9]{24}$/) ? [{ _id: slugOrId }] : [])] }).lean();
  if (!cat) throw ApiError.badRequest(`Unknown category: ${slugOrId}`);
  return cat._id;
}

export async function createMedicine({ category, slug, ...input }) {
  const med = await Medicine.create({ ...input, slug: slug ?? slugify(input.name), category: await resolveCategory(category) });
  return med.toObject();
}

/** Admin controls MRP and selling price; selling price may never exceed MRP. */
export async function updateMedicine(id, { category, ...input }) {
  const med = await Medicine.findById(id);
  if (!med) throw ApiError.notFound('Medicine not found');
  if (category) med.category = await resolveCategory(category);
  med.set(input);
  await med.save(); // document validators enforce sellingPrice <= mrp
  return med.toObject();
}

export async function createCategory(input) {
  return (await Category.create({ ...input, slug: input.slug ?? slugify(input.name) })).toObject();
}

export async function updateCategory(id, input) {
  const cat = await Category.findByIdAndUpdate(id, input, { returnDocument: 'after', runValidators: true }).lean();
  if (!cat) throw ApiError.notFound('Category not found');
  return cat;
}

async function resolveTemplateItems(items) {
  if (!items) return undefined;
  const meds = await Medicine.find({ _id: { $in: items.map((i) => i.medicineId) }, isActive: true }).select('_id').lean();
  if (meds.length !== new Set(items.map((i) => i.medicineId)).size) throw ApiError.badRequest('Template contains unknown or inactive medicines');
  return items.map((i) => ({ medicine: i.medicineId, quantity: i.quantity }));
}

export async function createTemplate({ items, ...input }) {
  return (
    await Template.create({ ...input, slug: input.slug ?? slugify(input.name), items: await resolveTemplateItems(items) })
  ).toObject();
}

export async function updateTemplate(id, { items, ...input }) {
  const update = { ...input };
  if (items) update.items = await resolveTemplateItems(items);
  const t = await Template.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true }).lean();
  if (!t) throw ApiError.notFound('Template not found');
  return t;
}
