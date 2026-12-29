import bcrypt from 'bcryptjs';
import app from './src/app.js';
import { env } from './src/config/env.js';
import { pool, testConnection } from './src/config/database.js';

// Warn loudly when demo admin credentials are still active.
async function warnDefaultAdminPassword() {
  const [admins] = await pool.execute("SELECT email, password_hash FROM users WHERE user_role = 'admin' AND is_active = 1");
  for (const admin of admins) {
    if (await bcrypt.compare('admin123', admin.password_hash)) {
      console.warn(
        `[SECURITY] Akun admin ${admin.email} masih memakai password demo "admin123". ` +
          'Ganti sebelum online: npm run set-password -- <email> "<password baru>"'
      );
    }
  }
}

const server = app.listen(env.PORT, '0.0.0.0', async () => {
  try {
    await testConnection();
    console.log(`[SPMB SMAMBO API] Running on http://localhost:${env.PORT}/api/v1 (MySQL connected)`);
    await warnDefaultAdminPassword();
  } catch (err) {
    console.error('[SPMB SMAMBO API] Server started, but MySQL connection failed:', err.message);
  }
});

async function shutdown() {
  console.log('[SPMB SMAMBO API] Shutting down...');
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
