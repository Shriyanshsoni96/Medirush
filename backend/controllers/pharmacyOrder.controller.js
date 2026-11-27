import * as svc from '../services/pharmacyOrder.service.js';
import * as inventory from '../services/inventory.service.js';
import { salesSummary } from '../services/pharmacyStats.service.js';
import { created, ok } from '../utils/respond.js';

const pid = (req) => req.pharmacy._id;

// Offers & orders
export const offers = async (req, res) => ok(res, await svc.listOffers(pid(req)));
export const accept = async (req, res) =>
  ok(res, await svc.accept(pid(req), req.user.id, req.valid.params.id), { message: 'Order accepted' });
export const reject = async (req, res) => ok(res, await svc.reject(pid(req), req.valid.params.id));
export const list = async (req, res) => ok(res, await svc.listOrders(pid(req), req.valid.query));
export const get = async (req, res) => ok(res, await svc.getOrder(pid(req), req.valid.params.id));
export const advance = async (req, res) =>
  ok(res, await svc.advanceStatus(pid(req), req.user.id, req.valid.params.id, req.valid.body));
export const confirmReturn = async (req, res) =>
  ok(res, await svc.confirmReturn(pid(req), req.user.id, req.valid.params.id), { message: 'Return confirmed, stock restored' });

// Inventory
export const listInventory = async (req, res) => ok(res, await inventory.listInventory(pid(req), req.valid.query));
export const catalog = async (req, res) => ok(res, await inventory.searchCatalogForPharmacy(pid(req), req.valid.query));
export const addInventory = async (req, res) => created(res, await inventory.addInventory(pid(req), req.valid.body));
export const updateInventory = async (req, res) =>
  ok(res, await inventory.updateInventory(pid(req), req.valid.params.id, req.valid.body));

// Stats
export const stats = async (req, res) => ok(res, await salesSummary(pid(req), req.valid.query));
