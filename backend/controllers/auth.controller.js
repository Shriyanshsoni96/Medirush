import { ROLES } from '../constants/index.js';
import * as authService from '../services/auth.service.js';
import { created, ok } from '../utils/respond.js';

export const registerCustomer = async (req, res) =>
  created(res, await authService.registerCustomer(req.valid.body), 'Account created');

export const registerPharmacy = async (req, res) =>
  created(
    res,
    await authService.registerPharmacy(req.valid.body),
    'Pharmacy registered. You can go online after admin approval.'
  );

export const registerRider = async (req, res) =>
  created(
    res,
    await authService.registerRider(req.valid.body),
    'Rider registered. You can accept deliveries after admin approval.'
  );

/** Factory so each app has its own login endpoint bound to one role. */
export const loginAs = (role) => async (req, res) => ok(res, await authService.login(role, req.valid.body));

export const loginCustomer = loginAs(ROLES.CUSTOMER);
export const loginPharmacy = loginAs(ROLES.PHARMACY);
export const loginRider = loginAs(ROLES.RIDER);
export const loginAdmin = loginAs(ROLES.ADMIN);

export const me = async (req, res) => ok(res, await authService.getMe(req.user));
