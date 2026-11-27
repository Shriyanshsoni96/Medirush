import { ApiError } from '../utils/ApiError.js';

const formatIssues = (issues) =>
  issues.map((i) => ({ field: i.path.join('.') || '(root)', message: i.message }));

/**
 * Validates request parts against zod schemas: validate({ body, params, query }).
 * Parsed (coerced, stripped) values are stored on `req.valid.{body,params,query}`.
 * Express 5 makes req.query read-only, so controllers should read from req.valid.
 */
export const validate = (schemas) => (req, _res, next) => {
  req.valid = req.valid || {};
  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) throw ApiError.validation(formatIssues(result.error.issues));
    req.valid[part] = result.data;
  }
  next();
};
