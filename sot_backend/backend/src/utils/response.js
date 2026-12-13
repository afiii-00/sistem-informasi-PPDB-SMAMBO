/**
 * Sends a standardized success JSON envelope: { success, message, data, meta }.
 */
export function sendSuccess(res, { statusCode = 200, message = 'OK', data = null, meta = null } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  });
}

/**
 * Sends a standardized error JSON envelope: { success, message, data, meta }.
 */
export function sendError(res, { statusCode = 500, message = 'Internal Server Error', meta = null } = {}) {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    meta,
  });
}
