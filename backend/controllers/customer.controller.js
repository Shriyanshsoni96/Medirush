import * as customers from '../services/customer.service.js';
import { ok } from '../utils/respond.js';

export const getMe = async (req, res) => ok(res, await customers.getProfile(req.user.id));
export const updateMe = async (req, res) => ok(res, await customers.updateProfile(req.user.id, req.valid.body));
export const changePassword = async (req, res) =>
  ok(res, await customers.changePassword(req.user.id, req.valid.body), {
    message: 'Password changed. Other devices have been signed out.',
  });
export const frequent = async (req, res) => ok(res, await customers.frequentlyOrdered(req.user.id, req.valid.query));
