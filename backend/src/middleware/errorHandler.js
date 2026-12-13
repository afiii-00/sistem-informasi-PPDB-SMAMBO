import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/response.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
    meta: { code: 'NOT_FOUND' },
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      meta: {
        code: err.code,
        ...(err.details ? { errors: err.details } : {}),
      },
    });
  }

  if (err?.code === 'ER_DUP_ENTRY') {
    return sendError(res, {
      statusCode: 409,
      message: 'Data duplikat terdeteksi (Email, NIK, atau NISN sudah terdaftar).',
      meta: { code: 'DUPLICATE_ENTRY' },
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return sendError(res, {
      statusCode: 400,
      message: 'Ukuran file maksimal 2 MB.',
      meta: { code: 'FILE_TOO_LARGE' },
    });
  }

  if (env.NODE_ENV !== 'production') {
    console.error('[Unhandled Error]', err);
  }

  return sendError(res, {
    statusCode: 500,
    message: 'Terjadi kesalahan internal pada server.',
    meta: { code: 'INTERNAL_SERVER_ERROR' },
  });
}
