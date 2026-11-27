import { business } from '../config/business.js';
import { DELIVERY_STATUS, PAYMENT_METHOD } from '../constants/index.js';
import { Delivery, Pharmacy } from '../models/index.js';

/**
 * Creates the delivery request when a pharmacy marks an order READY_FOR_PICKUP.
 * Riders discover it by query (Phase 2d) — it stays open until a rider accepts
 * or an admin intervenes. Pickup/drop details are snapshotted.
 */
export async function createDeliveryForOrder(order, session) {
  const pharmacy = await Pharmacy.findById(order.pharmacy).session(session).lean();
  const [delivery] = await Delivery.create(
    [
      {
        order: order._id,
        orderNumber: order.orderNumber,
        pharmacy: pharmacy._id,
        customer: order.customer,
        status: DELIVERY_STATUS.SEARCHING,
        pickupAddress: pharmacy.address,
        pickupPincode: pharmacy.address.pincode,
        pharmacyName: pharmacy.name,
        pharmacyPhone: pharmacy.phone,
        dropAddress: order.deliveryAddress,
        customerName: order.deliveryAddress.fullName,
        customerPhone: order.deliveryAddress.phone,
        itemCount: order.items.reduce((n, i) => n + i.quantity, 0),
        requiresPrescription: order.requiresPrescription,
        codAmount: order.payment.method === PAYMENT_METHOD.COD ? order.pricing.grandTotal : 0,
        riderFee: business.riderEarningPerDelivery,
      },
    ],
    { session }
  );
  return delivery;
}
