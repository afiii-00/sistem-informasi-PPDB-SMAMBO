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

  if (err?.name === 'MulterError') {
    return sendError(res, {
      statusCode: 400,
      message: 'Unggahan berkas tidak valid. Kirim satu file pada field "file".',
      meta: { code: 'INVALID_UPLOAD' },
    });
  }

  // body-parser errors (malformed JSON, oversized body, bad charset)
  if (err?.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      message: 'Format JSON pada request tidak valid.',
      meta: { code: 'INVALID_JSON' },
    });
  }

  if (err?.type === 'entity.too.large') {
    return sendError(res, {
      statusCode: 413,
      message: 'Ukuran data request terlalu besar.',
      meta: { code: 'PAYLOAD_TOO_LARGE' },
    });
  }

  if (err?.status >= 400 && err?.status < 500 && err?.expose) {
    return sendError(res, {
      statusCode: err.status,
      message: 'Request tidak valid.',
      meta: { code: 'BAD_REQUEST' },
    });
  }

  if (['ER_TRUNCATED_WRONG_VALUE', 'ER_DATA_TOO_LONG', 'ER_WARN_DATA_OUT_OF_RANGE', 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD'].includes(err?.code)) {
    return sendError(res, {
      statusCode: 400,
      message: 'Format atau panjang data tidak valid.',
      meta: { code: 'VALIDATION_ERROR' },
    });
  }

  console.error('[Unhandled Error]', env.NODE_ENV === 'production' ? err?.message : err);

  return sendError(res, {
    statusCode: 500,
    message: 'Terjadi kesalahan internal pada server.',
    meta: { code: 'INTERNAL_SERVER_ERROR' },
  });
}
