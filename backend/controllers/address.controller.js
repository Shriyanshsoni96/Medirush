import * as addresses from '../services/address.service.js';
import { created, ok } from '../utils/respond.js';

export const list = async (req, res) => ok(res, await addresses.listAddresses(req.user.id));
export const create = async (req, res) => created(res, await addresses.createAddress(req.user.id, req.valid.body));
export const update = async (req, res) =>
  ok(res, await addresses.updateAddress(req.user.id, req.valid.params.id, req.valid.body));
export const setDefault = async (req, res) =>
  ok(res, await addresses.setDefaultAddress(req.user.id, req.valid.params.id));
export const remove = async (req, res) => ok(res, await addresses.deleteAddress(req.user.id, req.valid.params.id));
