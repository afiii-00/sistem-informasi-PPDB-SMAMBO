import * as announcementService from '../services/announcementService.js';
import { sendSuccess } from '../utils/response.js';

export async function listAnnouncements(req, res, next) {
  try {
    const data = await announcementService.listAnnouncements();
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

export async function createAnnouncement(req, res, next) {
  try {
    const data = await announcementService.createAnnouncement(req.user, req.body || {});
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Pengumuman berhasil dibuat',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAnnouncement(req, res, next) {
  try {
    const data = await announcementService.updateAnnouncement(req.params.id, req.user, req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengumuman berhasil diperbarui',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAnnouncement(req, res, next) {
  try {
    const data = await announcementService.deleteAnnouncement(req.params.id, req.user);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengumuman berhasil dihapus',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
