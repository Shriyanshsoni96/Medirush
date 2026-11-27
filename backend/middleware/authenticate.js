import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { User } from '../models/index.js';

/**
 * Verifies the Bearer token and attaches `req.user = { id, role, profileId, name, email }`.
 * The user is re-read from the DB so deactivated accounts lose access immediately.
 */
export async function authenticate(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token';
    throw ApiError.unauthorized(msg);
  }

  const user = await User.findById(payload.sub).select('name email role isActive tokenVersion').lean();
  if (!user || !user.isActive || user.role !== payload.role) {
    throw ApiError.unauthorized('Account not found or disabled');
  }
  if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw ApiError.unauthorized('Session expired, please log in again');
  }

  req.user = {
    id: String(user._id),
    role: user.role,
    profileId: payload.profileId,
    name: user.name,
    email: user.email,
  };
  next();
}
