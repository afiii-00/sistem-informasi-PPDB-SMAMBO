import { pool } from '../config/database.js';

export const userRepository = {
  async findByEmail(email, conn = pool) {
    const [rows] = await conn.execute(
      'SELECT id, email, password_hash, full_name, phone, user_role, is_active FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [email]
    );
    return rows[0] || null;
  },

  async findById(id, conn = pool) {
    const [rows] = await conn.execute(
      'SELECT id, email, full_name, phone, user_role, is_active, created_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  async createUser({ email, passwordHash, fullName, phone, role = 'applicant' }, conn = pool) {
    const [result] = await conn.execute(
      `INSERT INTO users (email, password_hash, full_name, phone, user_role, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [email, passwordHash, fullName, phone, role]
    );
    return result.insertId;
  },
};
