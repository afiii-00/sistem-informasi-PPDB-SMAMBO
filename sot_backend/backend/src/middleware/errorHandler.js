import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';

/**
 * Handles unmatched routes by forwarding a 404 AppError.
 */
export function notFoundHandler(req, res, next) {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404, 'NOT_FOUND'));
}

/**
 * Global Express error-handling middleware.
 * Maps AppError, MySQL constraint errors, and unexpected errors to standard envelope.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError || err.isOperational) {
    const meta = {
      code: err.code || 'APP_ERROR',
      ...(err.details ? { errors: err.details } : {}),
    };
    return sendError(res, {
      statusCode: err.statusCode || 500,
      message: err.message,
      meta,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Format JSON pada request body tidak valid',
      meta: { code: 'INVALID_JSON' },
    });
  }

  if (err.code === 'ER_DUP_ENTRY') {
    return sendError(res, {
      statusCode: 409,
      message: 'Data sudah terdaftar dan tidak boleh duplikat',
      meta: { code: 'CONFLICT' },
    });
  }

  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return sendError(res, {
      statusCode: 400,
      message: 'Referensi data tidak ditemukan',
      meta: { code: 'FOREIGN_KEY_ERROR' },
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('[ErrorHandler]', err);
  }

  return sendError(res, {
    statusCode: 500,
    message: env.nodeEnv === 'production' ? 'Terjadi kesalahan internal pada server' : err.message || 'Internal Server Error',
    meta: { code: 'INTERNAL_ERROR' },
  });
}
