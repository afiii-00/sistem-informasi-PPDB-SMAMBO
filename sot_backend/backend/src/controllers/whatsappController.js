import * as whatsappService from '../services/whatsappService.js';
import { sendSuccess } from '../utils/response.js';

export async function listWhatsAppLogs(req, res, next) {
  try {
    const data = await whatsappService.listWhatsAppLogs({ status: req.query.status });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Log WhatsApp berhasil diambil',
      data,
      meta: { total: data.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function retryWhatsAppLog(req, res, next) {
  try {
    const data = await whatsappService.retryWhatsAppLog(req.params.messageCode, req.user);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pesan WhatsApp berhasil dikirim ulang',
      data,
    });
  } catch (err) {
    return next(err);
  }
}
