import * as accountService from '../services/account.service.js';
import { ok } from '../utils/respond.js';

// Pharmacy self-service
export const getPharmacyMe = async (req, res) => ok(res, await accountService.getPharmacyProfile(req.user.profileId));
export const updatePharmacyMe = async (req, res) =>
  ok(res, await accountService.updatePharmacyProfile(req.user.profileId, req.valid.body));
export const setPharmacyAvailability = async (req, res) =>
  ok(res, await accountService.setPharmacyAvailability(req.pharmacy, req.valid.body.isOnline));

// Rider self-service
export const getRiderMe = async (req, res) => ok(res, await accountService.getRiderProfile(req.user.profileId));
export const setRiderAvailability = async (req, res) =>
  ok(res, await accountService.setRiderAvailability(req.rider, req.valid.body.isOnline));

// Admin
export const listAccounts = (kind) => async (req, res) =>
  ok(res, await accountService.listAccounts(kind, req.valid.query));

export const updateAccountStatus = (kind) => async (req, res) =>
  ok(res, await accountService.updateAccountStatus(kind, req.valid.params.id, req.valid.body, req.user.id));
