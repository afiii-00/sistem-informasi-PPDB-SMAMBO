/**
 * Ganti kata sandi akun (admin/panitia atau siswa) secara aman dari terminal.
 *
 * Pemakaian:
 *   npm run set-password -- panitia@smambo.sch.id "KataSandiBaruYangKuat123"
 *
 * Wajib dijalankan sebelum deploy, karena data demo memakai password default (admin123 / siswa123).
 */
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/database.js';

const [, , email, newPassword] = process.argv;

if (!email || !newPassword) {
  console.error('Pemakaian: npm run set-password -- <email> "<kata sandi baru>"');
  process.exit(1);
}
if (newPassword.length < 12 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
  console.error('Kata sandi minimal 12 karakter dan harus mengandung huruf dan angka.');
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(newPassword, 12);
  const [result] = await pool.execute('UPDATE users SET password_hash = ? WHERE LOWER(email) = LOWER(?)', [hash, email]);
  if (result.affectedRows === 0) {
    console.error(`Akun dengan email ${email} tidak ditemukan.`);
    process.exitCode = 1;
  } else {
    console.log(`Kata sandi untuk ${email} berhasil diperbarui.`);
  }
} catch (err) {
  console.error('Gagal memperbarui kata sandi:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
