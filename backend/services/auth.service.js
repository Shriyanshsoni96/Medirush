import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { ROLES } from '../constants/index.js';
import { Pharmacy, Rider, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { signAccessToken } from '../utils/jwt.js';
import { withTransaction } from '../utils/withTransaction.js';
import { serializePharmacy, serializeRider, serializeUser } from '../serializers/account.serializer.js';

// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-password-1', 10);

const PROFILE = {
  [ROLES.PHARMACY]: { Model: Pharmacy, userField: 'owner', serialize: serializePharmacy, key: 'pharmacy' },
  [ROLES.RIDER]: { Model: Rider, userField: 'user', serialize: serializeRider, key: 'rider' },
};

async function loadProfile(role, userId, session) {
  const cfg = PROFILE[role];
  if (!cfg) return null;
  return cfg.Model.findOne({ [cfg.userField]: userId }).session(session ?? null);
}

export function buildAuthResponse(user, profile) {
  const token = signAccessToken({
    userId: user._id,
    role: user.role,
    profileId: profile?._id,
    tokenVersion: user.tokenVersion,
  });
  const body = { token, user: serializeUser(user) };
  const cfg = PROFILE[user.role];
  if (cfg) body[cfg.key] = cfg.serialize(profile);
  return body;
}

async function assertEmailPhoneFree({ email, phone }, session) {
  const existing = await User.findOne({ $or: [{ email }, { phone }] })
    .select('email phone')
    .session(session ?? null)
    .lean();
  if (!existing) return;
  const field = existing.email === email ? 'email' : 'phone';
  throw ApiError.conflict(`An account with this ${field} already exists`, 'DUPLICATE', { fields: [field] });
}

async function createUser({ name, email, phone, password }, role, session) {
  const passwordHash = await User.hashPassword(password, env.BCRYPT_ROUNDS);
  const [user] = await User.create([{ name, email, phone, passwordHash, role }], { session });
  return user;
}

export async function registerCustomer(input) {
  await assertEmailPhoneFree(input);
  const user = await createUser(input, ROLES.CUSTOMER);
  return buildAuthResponse(user, null);
}

/** Creates the owner account + pharmacy profile atomically. Profile starts PENDING. */
export async function registerPharmacy({ pharmacy: p, ...account }) {
  return withTransaction(async (session) => {
    await assertEmailPhoneFree(account, session);
    const licenseTaken = await Pharmacy.exists({ licenseNumber: p.licenseNumber.toUpperCase() }).session(session);
    if (licenseTaken) {
      throw ApiError.conflict('A pharmacy with this license number is already registered', 'DUPLICATE', {
        fields: ['pharmacy.licenseNumber'],
      });
    }

    const user = await createUser(account, ROLES.PHARMACY, session);
    const [pharmacy] = await Pharmacy.create(
      [
        {
          owner: user._id,
          name: p.name,
          licenseNumber: p.licenseNumber,
          gstin: p.gstin,
          phone: p.phone,
          address: { ...p.address, fullName: p.name, phone: p.phone },
          servicePincodes: p.servicePincodes?.length ? p.servicePincodes : [p.address.pincode],
        },
      ],
      { session }
    );
    return buildAuthResponse(user, pharmacy);
  });
}

/** Creates the rider account + rider profile atomically. Profile starts PENDING. */
export async function registerRider({ rider: r, ...account }) {
  return withTransaction(async (session) => {
    await assertEmailPhoneFree(account, session);
    const user = await createUser(account, ROLES.RIDER, session);
    const [rider] = await Rider.create([{ user: user._id, ...r }], { session });
    return buildAuthResponse(user, rider);
  });
}

/**
 * Role-specific login. A valid account of a different role gets the same generic
 * error as a wrong password, so apps can't be used to probe other roles' accounts.
 * Pending/rejected/suspended pharmacies and riders CAN log in (to see their status);
 * operational routes are blocked separately by requireApproved.
 */
export async function login(role, { email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !valid || user.role !== role) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled', 'ACCOUNT_DISABLED');

  user.lastLoginAt = new Date();
  await user.save();

  const profile = await loadProfile(role, user._id);
  if (PROFILE[role] && !profile) throw ApiError.forbidden('Profile not found for this account');
  return buildAuthResponse(user, profile);
}

export async function getMe({ id, role }) {
  const user = await User.findById(id);
  if (!user) throw ApiError.unauthorized();
  const profile = await loadProfile(role, user._id);
  const body = { user: serializeUser(user) };
  const cfg = PROFILE[role];
  if (cfg) body[cfg.key] = cfg.serialize(profile);
  return body;
}
