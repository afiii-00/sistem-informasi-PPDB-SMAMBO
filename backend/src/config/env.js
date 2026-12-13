import dotenv from 'dotenv';

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 5000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  DB_HOST: process.env.DB_HOST || '127.0.0.1',
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  DB_NAME: process.env.DB_NAME || 'ppdb_smambo',
  JWT_SECRET: process.env.JWT_SECRET || 'ppdb_smambo_dev_secret',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  FONNTE_TOKEN: process.env.FONNTE_TOKEN || '',
  FONNTE_API_URL: process.env.FONNTE_API_URL || 'https://api.fonnte.com/send',
};
