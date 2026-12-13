import { testConnection } from '../config/database.js';
import { sendSuccess } from '../utils/response.js';

export const healthController = {
  async check(_req, res, next) {
    try {
      const dbOk = await testConnection();
      return sendSuccess(res, {
        message: 'PPDB SMAMBO Backend is healthy',
        data: {
          status: 'ok',
          database: dbOk ? 'connected' : 'disconnected',
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err) {
      return next(err);
    }
  },
};
