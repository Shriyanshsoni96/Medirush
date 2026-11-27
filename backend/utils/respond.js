/** Uniform success envelope: { success: true, data, message? } */
export function ok(res, data, { status = 200, message } = {}) {
  const body = { success: true, data };
  if (message) body.message = message;
  return res.status(status).json(body);
}

export function created(res, data, message) {
  return ok(res, data, { status: 201, message });
}
