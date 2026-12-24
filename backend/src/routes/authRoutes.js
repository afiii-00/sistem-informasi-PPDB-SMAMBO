import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { rateLimit, loginAttemptLimiter } from '../middleware/rateLimiter.js';

const router = Router();

const loginIpLimiter = rateLimit({
  keyPrefix: 'login-ip',
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Terlalu banyak permintaan masuk dari jaringan Anda. Silakan coba lagi beberapa menit lagi.',
});

const registerLimiter = rateLimit({
  keyPrefix: 'register-ip',
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak pendaftaran akun dari jaringan Anda. Silakan coba lagi nanti.',
});

router.post('/register', registerLimiter, authController.register);
router.post('/login', loginIpLimiter, loginAttemptLimiter(), authController.login);
router.get('/me', authenticate, authController.me);

export default router;
