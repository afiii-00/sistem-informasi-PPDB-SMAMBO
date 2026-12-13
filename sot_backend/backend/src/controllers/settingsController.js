import * as settingsService from '../services/settingsService.js';
import { sendSuccess } from '../utils/response.js';

export async function getSettings(req, res, next) {
  try {
    const data = await settingsService.getSettings();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengaturan PPDB berhasil diambil',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const data = await settingsService.updateSettings(req.user, req.body || {});
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengaturan PPDB berhasil diperbarui',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
