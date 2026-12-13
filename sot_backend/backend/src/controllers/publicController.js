import * as publicService from '../services/publicService.js';
import { sendSuccess } from '../utils/response.js';

export async function getPublicInfo(req, res, next) {
  try {
    const data = await publicService.getPublicInfo();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Informasi PPDB berhasil diambil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicAnnouncements(req, res, next) {
  try {
    const data = await publicService.getPublicAnnouncements();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pengumuman berhasil diambil',
      data,
      meta: { total: data.length },
    });
  } catch (err) {
    return next(err);
  }
}
