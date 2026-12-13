import app from './src/app.js';
import { env } from './src/config/env.js';
import { pool, testConnection } from './src/config/database.js';

const server = app.listen(env.PORT, async () => {
  try {
    await testConnection();
    console.log(`[PPDB SMAMBO API] Running on http://localhost:${env.PORT}/api/v1 (MySQL connected)`);
  } catch (err) {
    console.error('[PPDB SMAMBO API] Server started, but MySQL connection failed:', err.message);
  }
});

async function shutdown() {
  console.log('[PPDB SMAMBO API] Shutting down...');
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
