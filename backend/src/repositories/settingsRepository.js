import { pool } from '../config/database.js';

export const settingsRepository = {
  async get(conn = pool) {
    const [rows] = await conn.execute('SELECT * FROM ppdb_settings WHERE id = 1 LIMIT 1');
    return rows[0] || null;
  },

  async update(payload, conn = pool) {
    await conn.execute(
      `INSERT INTO ppdb_settings (
        id, academic_year, wave_name, quota, registration_open, start_date, end_date,
        school_name, school_address, school_phone, school_email
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        academic_year = VALUES(academic_year),
        wave_name = VALUES(wave_name),
        quota = VALUES(quota),
        registration_open = VALUES(registration_open),
        start_date = VALUES(start_date),
        end_date = VALUES(end_date),
        school_name = VALUES(school_name),
        school_address = VALUES(school_address),
        school_phone = VALUES(school_phone),
        school_email = VALUES(school_email)`,
      [
        payload.academicYear,
        payload.waveName,
        Number(payload.quota || 200),
        payload.registrationOpen ? 1 : 0,
        payload.startDate || null,
        payload.endDate || null,
        payload.schoolName,
        payload.schoolAddress || '',
        payload.schoolPhone || '',
        payload.schoolEmail || '',
      ]
    );
    return this.get(conn);
  },
};
