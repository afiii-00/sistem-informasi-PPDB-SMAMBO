import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // Return DATE columns as 'YYYY-MM-DD' strings (avoids timezone shifts and "Sat Jan 01" formatting bugs).
  dateStrings: ['DATE'],
  // Needed for MySQL 8.4+/9 caching_sha2_password over Railway's internal private network.
  allowPublicKeyRetrieval: true,
});

export async function testConnection() {
  const [rows] = await pool.execute('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
}

export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}
