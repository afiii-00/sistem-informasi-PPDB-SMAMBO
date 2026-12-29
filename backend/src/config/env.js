import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const rawCorsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
const corsOrigins = rawCorsOrigin
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  PORT: Number(process.env.PORT || 5000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  // Supports both standard DB_* vars and Railway's built-in MYSQL* vars automatically.
  DB_HOST: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
  DB_PORT: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  DB_USER: process.env.DB_USER || process.env.MYSQLUSER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? '',
  DB_NAME: process.env.DB_NAME || process.env.MYSQLDATABASE || 'spmb_smambo',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CORS_ORIGIN: rawCorsOrigin,
  CORS_ORIGINS: corsOrigins,
  FONNTE_TOKEN: process.env.FONNTE_TOKEN || '',
  FONNTE_API_URL: process.env.FONNTE_API_URL || 'https://api.fonnte.com/send',
  TRUST_PROXY: process.env.TRUST_PROXY || (process.env.NODE_ENV === 'production' ? '1' : ''),
};

// A missing/weak JWT secret lets anyone forge admin tokens. Refuse to start without a strong one.
if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || env.JWT_SECRET === 'spmb_smambo_dev_secret') {
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET wajib diisi minimal 32 karakter acak di environment production.');
  }
  if (!env.JWT_SECRET) {
    env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
    console.warn('[env] JWT_SECRET kosong: memakai secret acak sementara (token akan invalid setiap restart).');
  } else {
    console.warn('[env] JWT_SECRET terlalu lemah. Gunakan minimal 32 karakter acak.');
  }
}
