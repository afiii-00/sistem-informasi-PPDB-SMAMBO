import { pool } from '../config/database.js';

export async function getSettings(conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       id,
       academic_year,
       wave_name,
       quota,
       registration_open,
       DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
       DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
       school_name,
       school_address,
       school_phone,
       school_email,
       updated_at
     FROM ppdb_settings
     WHERE id = 1
     LIMIT 1`,
  );
  return rows[0] || null;
}

export async function updateSettings(
  {
    academicYear,
    waveName,
    quota,
    registrationOpen,
    startDate,
    endDate,
    schoolName,
    schoolAddress,
    schoolPhone,
    schoolEmail,
  },
  conn = pool,
) {
  await conn.execute(
    `UPDATE ppdb_settings
     SET academic_year = ?,
         wave_name = ?,
         quota = ?,
         registration_open = ?,
         start_date = ?,
         end_date = ?,
         school_name = ?,
         school_address = ?,
         school_phone = ?,
         school_email = ?
     WHERE id = 1`,
    [
      academicYear,
      waveName,
      quota,
      registrationOpen ? 1 : 0,
      startDate || null,
      endDate || null,
      schoolName,
      schoolAddress,
      schoolPhone,
      schoolEmail,
    ],
  );
  return getSettings(conn);
}
