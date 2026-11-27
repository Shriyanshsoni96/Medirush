import * as svc from '../services/rider.service.js';
import { ok } from '../utils/respond.js';

export const requests = async (req, res) => ok(res, await svc.listRequests(req.rider));
export const accept = async (req, res) =>
  ok(res, await svc.acceptRequest(req.rider, req.valid.params.id, req.user.id), { message: 'Delivery accepted' });
export const reject = async (req, res) => ok(res, await svc.rejectRequest(req.rider, req.valid.params.id));
export const active = async (req, res) => ok(res, await svc.getActive(req.rider));
export const history = async (req, res) => ok(res, await svc.listHistory(req.rider, req.valid.query));
export const get = async (req, res) => ok(res, await svc.getDelivery(req.rider, req.valid.params.id));
export const advance = async (req, res) =>
  ok(res, await svc.advance(req.rider, req.valid.params.id, req.user.id, req.valid.body));
export const complete = async (req, res) =>
  ok(res, await svc.complete(req.rider, req.valid.params.id, req.user.id, req.valid.body), { message: 'Delivered' });
export const fail = async (req, res) =>
  ok(res, await svc.fail(req.rider, req.valid.params.id, req.user.id, req.valid.body));
export const earnings = async (req, res) => ok(res, await svc.earningsSummary(req.rider));
