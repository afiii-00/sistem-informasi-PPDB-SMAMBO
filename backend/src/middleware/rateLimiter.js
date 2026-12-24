import { AppError } from '../utils/AppError.js';

/**
 * Lightweight in-memory rate limiter (single-instance deployments).
 * For multi-instance production, move the store to Redis.
 */
function createStore() {
  const hits = new Map();
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, 60 * 1000);
  sweep.unref();

  return {
    get(key) {
      const entry = hits.get(key);
      if (!entry || entry.resetAt <= Date.now()) return null;
      return entry;
    },
    increment(key, windowMs) {
      const now = Date.now();
      let entry = hits.get(key);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + windowMs };
        hits.set(key, entry);
      }
      entry.count += 1;
      return entry;
    },
    reset(key) {
      hits.delete(key);
    },
  };
}

function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function tooMany(res, entry, message) {
  const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 1000));
  res.setHeader('Retry-After', String(retryAfterSec));
  return new AppError(message, 429, 'TOO_MANY_REQUESTS', [{ retryAfterSeconds: retryAfterSec }]);
}

/** Generic limiter: counts every request per IP. */
export function rateLimit({ windowMs, max, message, keyPrefix }) {
  const store = createStore();
  return (req, res, next) => {
    const entry = store.increment(`${keyPrefix}:${clientIp(req)}`, windowMs);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) return next(tooMany(res, entry, message));
    return next();
  };
}

/**
 * Login brute-force guard: counts FAILED attempts per (IP + identifier) and per identifier
 * globally. A successful login clears the counters for that pair.
 */
export function loginAttemptLimiter({ windowMs = 15 * 60 * 1000, maxPerPair = 5, maxPerIdentifier = 20 } = {}) {
  const store = createStore();
  const message = 'Terlalu banyak percobaan masuk yang gagal. Silakan coba lagi beberapa menit lagi.';

  return (req, res, next) => {
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase() : '';
    const pairKey = `pair:${clientIp(req)}:${identifier}`;
    const idKey = `id:${identifier}`;

    const pair = store.get(pairKey);
    if (pair && pair.count >= maxPerPair) return next(tooMany(res, pair, message));
    const ident = identifier ? store.get(idKey) : null;
    if (ident && ident.count >= maxPerIdentifier) return next(tooMany(res, ident, message));

    res.on('finish', () => {
      if (res.statusCode === 401) {
        store.increment(pairKey, windowMs);
        if (identifier) store.increment(idKey, windowMs);
      } else if (res.statusCode >= 200 && res.statusCode < 300) {
        store.reset(pairKey);
      }
    });
    return next();
  };
}
