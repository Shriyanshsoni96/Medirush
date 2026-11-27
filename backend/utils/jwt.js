import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'medirush-api';

export function signAccessToken({ userId, role, profileId, tokenVersion = 0 }) {
  return jwt.sign({ role, profileId: profileId ? String(profileId) : undefined, tv: tokenVersion }, env.JWT_SECRET, {
    subject: String(userId),
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: ISSUER,
    algorithm: 'HS256',
  });
}

/** Returns the decoded payload or throws (jsonwebtoken errors). */
export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { issuer: ISSUER, algorithms: ['HS256'] });
}
