import { ApiError } from '../utils/ApiError.js';
import { ACCOUNT_STATUS, ROLES } from '../constants/index.js';
import { Pharmacy, Rider } from '../models/index.js';

const MESSAGES = {
  [ACCOUNT_STATUS.PENDING]: 'Your account is awaiting admin approval',
  [ACCOUNT_STATUS.REJECTED]: 'Your registration was rejected',
  [ACCOUNT_STATUS.SUSPENDED]: 'Your account is suspended',
};

/**
 * Gate for operational pharmacy/rider routes. Loads the caller's profile and
 * attaches it as `req.pharmacy` or `req.rider`. Non-approved accounts get 403
 * with code ACCOUNT_<STATUS> so the frontends can show the right screen.
 */
export async function requireApproved(req, _res, next) {
  const { role, profileId } = req.user;
  const Model = role === ROLES.PHARMACY ? Pharmacy : role === ROLES.RIDER ? Rider : null;
  if (!Model) throw ApiError.forbidden();

  const profile = await Model.findById(profileId);
  if (!profile) throw ApiError.forbidden('Profile not found');

  if (profile.accountStatus !== ACCOUNT_STATUS.APPROVED) {
    throw ApiError.forbidden(MESSAGES[profile.accountStatus], `ACCOUNT_${profile.accountStatus}`);
  }

  if (role === ROLES.PHARMACY) req.pharmacy = profile;
  else req.rider = profile;
  next();
}
