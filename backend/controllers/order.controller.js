import * as billing from '../services/billing.service.js';
import * as orders from '../services/order.service.js';
import * as reviews from '../services/review.service.js';
import { created, ok } from '../utils/respond.js';

/** Always 200: an unfulfillable cart is a normal answer (fulfillable=false + issues), not an error. */
export const quote = async (req, res) => {
  const { quote: body } = await billing.buildQuote(req.user.id, req.valid.body);
  return ok(res, body);
};

export const place = async (req, res) => created(res, await orders.placeOrder(req.user.id, req.valid.body));
export const demoPay = async (req, res) =>
  ok(res, await orders.demoPayment(req.user.id, req.valid.params.id, req.valid.body));
export const switchToCod = async (req, res) => ok(res, await orders.switchToCod(req.user.id, req.valid.params.id));
export const cancel = async (req, res) => ok(res, await orders.cancelByCustomer(req.user.id, req.valid.params.id));
export const listMine = async (req, res) => ok(res, await orders.listMyOrders(req.user.id, req.valid.query));
export const review = async (req, res) =>
  created(res, await reviews.createReview(req.user.id, req.valid.params.id, req.valid.body), 'Thanks for your feedback!');
export const reorder = async (req, res) => ok(res, await reviews.reorder(req.user.id, req.valid.params.id));
export const getMine =async (req, res) => ok(res, await orders.getMyOrder(req.user.id, req.valid.params.id));
