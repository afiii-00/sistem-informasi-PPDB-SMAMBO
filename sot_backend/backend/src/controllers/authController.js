import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';

export async function register(req, res, next) {
  try {
    const data = await authService.register(req.body || {});
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Registrasi akun berhasil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const data = await authService.login(req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login berhasil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const data = await authService.getMe(req.user);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profil pengguna berhasil diambil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
