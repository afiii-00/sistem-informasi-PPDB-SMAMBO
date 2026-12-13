import { pool } from '../config/database.js';

export async function findById(id, conn = pool) {
  const [rows] = await conn.execute(
    'SELECT id, email, full_name, phone, user_role, is_active, created_at FROM users WHERE id = ? LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

export async function findByEmail(email, conn = pool) {
  const [rows] = await conn.execute(
    'SELECT id, email, password_hash, full_name, phone, user_role, is_active, created_at FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  return rows[0] || null;
}

export async function findAdminByEmail(email, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT id, email, password_hash, full_name, phone, user_role, is_active, created_at
     FROM users
     WHERE email = ? AND user_role = 'admin'
     LIMIT 1`,
    [email],
  );
  return rows[0] || null;
}

export async function findApplicantByIdentifier(identifier, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       u.id,
       u.email,
       u.password_hash,
       u.full_name,
       u.phone,
       u.user_role,
       u.is_active,
       a.registration_number,
       a.application_status
     FROM users u
     LEFT JOIN applications a ON a.user_id = u.id
     WHERE u.user_role = 'applicant'
       AND (u.email = ? OR u.phone = ? OR a.registration_number = ?)
     LIMIT 1`,
    [identifier, identifier, identifier],
  );
  return rows[0] || null;
}

export async function createUser({ email, passwordHash, fullName, phone, userRole = 'applicant' }, conn = pool) {
  const [result] = await conn.execute(
    `INSERT INTO users (email, password_hash, full_name, phone, user_role, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [email, passwordHash, fullName, phone, userRole],
  );
  return result.insertId;
}
