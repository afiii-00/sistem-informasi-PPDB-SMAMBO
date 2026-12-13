import { authService } from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';

export const authController = {
  async register(req, res, next) {
    try {
      const result = await authService.register(req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Registrasi akun berhasil',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async login(req, res, next) {
    try {
      const result = await authService.login(req.body);
      return sendSuccess(res, {
        message: 'Login berhasil',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  },

  async me(req, res, next) {
    try {
      const user = await authService.getMe(req.user.id);
      return sendSuccess(res, {
        message: 'Profil pengguna berhasil diambil',
        data: user,
      });
    } catch (err) {
      return next(err);
    }
  },
};
