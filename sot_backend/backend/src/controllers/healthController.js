import { testConnection } from '../config/database.js';
import { sendSuccess } from '../utils/response.js';

/**
 * Health check endpoint handler.
 * Verifies Express server and MySQL pool connectivity via SELECT 1.
 */
export async function getHealth(req, res, next) {
  try {
    await testConnection();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'PPDB SMAMBO Backend is healthy',
      data: {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    return next(err);
  }
}
