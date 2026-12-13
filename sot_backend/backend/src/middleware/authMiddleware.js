import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as userRepository from '../repositories/userRepository.js';
import { AppError } from '../utils/AppError.js';

/**
 * Verifies the Bearer JWT token and attaches the authenticated user to req.user.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Token autentikasi tidak ditemukan', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token autentikasi tidak valid', 401, 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwt.secret);
    } catch {
      throw new AppError('Token autentikasi tidak valid atau telah kedaluwarsa', 401, 'UNAUTHORIZED');
    }

    const user = await userRepository.findById(payload.sub);
    if (!user || !user.is_active) {
      throw new AppError('Akun pengguna tidak ditemukan atau tidak aktif', 401, 'UNAUTHORIZED');
    }

    req.user = {
      id: Number(user.id),
      name: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.user_role,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restricts route access to users whose role is in allowedRoles.
 */
export function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Autentikasi diperlukan', 401, 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Anda tidak memiliki izin untuk mengakses resource ini', 403, 'FORBIDDEN'));
    }

    return next();
  };
}
