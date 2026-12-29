/**
 * One-time safe database initializer for Railway / fresh MySQL instances.
 * Checks if the `users` table already exists; if so, does nothing (never overwrites existing data).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.resolve(__dirname, '../sql/schema_and_seed.sql');

async function connectWithRetry(retries = 5, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await mysql.createConnection({
        host: env.DB_HOST,
        port: env.DB_PORT,
        user: env.DB_USER,
        password: env.DB_PASSWORD,
        database: env.DB_NAME,
        multipleStatements: true,
        charset: 'utf8mb4',
        allowPublicKeyRetrieval: true,
      });
    } catch (err) {
      if (attempt === retries) throw err;
      console.log(`[db:init] Menunggu MySQL siap (${attempt}/${retries})...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

async function main() {
  const conn = await connectWithRetry();

  try {
    const [existing] = await conn.query("SHOW TABLES LIKE 'users'");
    if (existing.length > 0) {
      console.log(`[db:init] Database "${env.DB_NAME}" sudah memiliki tabel. Melewati inisialisasi.`);
      return;
    }

    console.log(`[db:init] Menginisialisasi skema & data awal ke database "${env.DB_NAME}"...`);
    const sql = fs.readFileSync(sqlPath, 'utf8').replace(/^\uFEFF/, '');
    await conn.query(sql);
    const [tables] = await conn.query('SHOW TABLES');
    console.log(`[db:init] Selesai! ${tables.length} tabel siap digunakan.`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[db:init] Gagal inisialisasi database:', err.message);
  process.exit(1);
});
