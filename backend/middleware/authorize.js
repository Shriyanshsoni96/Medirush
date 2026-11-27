import { ApiError } from '../utils/ApiError.js';

/** Allows the request only if `req.user.role` is one of `roles`. Use after authenticate. */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) throw ApiError.forbidden();
    next();
  };
