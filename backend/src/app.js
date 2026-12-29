import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { rateLimit } from './middleware/rateLimiter.js';

const app = express();

app.disable('x-powered-by');
if (env.TRUST_PROXY) {
  // Needed behind a reverse proxy (Nginx/Vercel/Railway) so req.ip is the real client IP for rate limiting.
  app.set('trust proxy', /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY);
}

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser requests (curl, health checks, Postman) with no Origin header.
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (env.CORS_ORIGINS.includes(normalized)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

// Global safety net against request flooding (per IP).
app.use(
  '/api/v1',
  rateLimit({
    keyPrefix: 'global',
    windowMs: 60 * 1000,
    max: 300,
    message: 'Terlalu banyak permintaan. Silakan tunggu sebentar.',
  })
);

// NOTE: /uploads is intentionally NOT served statically. Applicant documents (KK, akta, etc.)
// are sensitive and are only reachable through the authenticated admin download endpoint.
app.use('/api/v1', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
