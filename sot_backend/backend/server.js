import app from './src/app.js';
import { pool } from './src/config/database.js';
import { env } from './src/config/env.js';

const server = app.listen(env.port, () => {
  console.log(`[Server] PPDB SMAMBO backend listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`[Server] Received ${signal}. Closing HTTP server and database pool...`);

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error('[Server] Error closing HTTP server:', serverErr);
    }

    try {
      await pool.end();
      console.log('[Server] Database pool closed.');
      process.exit(serverErr ? 1 : 0);
    } catch (poolErr) {
      console.error('[Server] Error closing database pool:', poolErr);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
