import { publicService } from '../services/publicService.js';
import { sendSuccess } from '../utils/response.js';

export const publicController = {
  async getInfo(_req, res, next) {
    try {
      const info = await publicService.getPublicInfo();
      return sendSuccess(res, {
        message: 'Informasi PPDB berhasil diambil',
        data: info,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getAnnouncements(_req, res, next) {
    try {
      const announcements = await publicService.getPublishedAnnouncements();
      return sendSuccess(res, {
        message: 'Daftar pengumuman berhasil diambil',
        data: announcements,
        meta: { total: announcements.length },
      });
    } catch (err) {
      return next(err);
    }
  },
};
