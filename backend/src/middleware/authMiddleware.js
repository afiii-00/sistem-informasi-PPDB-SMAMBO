import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new AppError('Token autentikasi tidak ditemukan', 401, 'UNAUTHORIZED'));
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = decoded;
    return next();
  } catch {
    return next(new AppError('Token tidak valid atau telah kedaluwarsa', 401, 'INVALID_TOKEN'));
  }
}

export function authorizeRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('Anda tidak memiliki izin untuk mengakses fitur ini', 403, 'FORBIDDEN'));
    }
    return next();
  };
}
