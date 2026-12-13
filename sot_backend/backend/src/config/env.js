import dotenv from 'dotenv';

dotenv.config();

const requiredInProduction = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];

const nodeEnv = process.env.NODE_ENV || 'development';

if (nodeEnv === 'production') {
  const missing = requiredInProduction.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

const port = Number.parseInt(process.env.PORT || '5000', 10);
const dbPort = Number.parseInt(process.env.DB_PORT || '3306', 10);

if (Number.isNaN(port) || port <= 0) {
  throw new Error('Invalid PORT environment variable');
}

if (Number.isNaN(dbPort) || dbPort <= 0) {
  throw new Error('Invalid DB_PORT environment variable');
}

export const env = {
  nodeEnv,
  port,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: dbPort,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    name: process.env.DB_NAME || 'ppdb_smambo',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
