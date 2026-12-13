import { pool } from '../config/database.js';

const FULL_APPLICATION_SELECT = `
  SELECT
    a.id,
    a.user_id,
    a.registration_number,
    a.academic_year,
    a.applicant_name,
    u.email,
    a.phone,
    a.nik,
    a.nisn,
    a.gender,
    a.place_of_birth,
    DATE_FORMAT(a.date_of_birth, '%Y-%m-%d') AS date_of_birth,
    a.home_address,
    a.father_name,
    a.father_job,
    a.mother_name,
    a.parent_phone,
    a.school_origin,
    a.school_npsn,
    a.graduation_year,
    a.track,
    a.average_score,
    a.application_status,
    a.revision_notes,
    a.created_at,
    a.updated_at
  FROM applications a
  INNER JOIN users u ON u.id = a.user_id
`;

export async function findByUserId(userId, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT id, user_id, registration_number, academic_year, applicant_name, phone, application_status, created_at
     FROM applications
     WHERE user_id = ?
     LIMIT 1`,
    [userId],
  );
  return rows[0] || null;
}

export async function findFullByUserId(userId, conn = pool) {
  const [rows] = await conn.execute(`${FULL_APPLICATION_SELECT} WHERE a.user_id = ? LIMIT 1`, [userId]);
  return rows[0] || null;
}

export async function findFullByRegistrationNumber(registrationNumber, conn = pool) {
  const [rows] = await conn.execute(`${FULL_APPLICATION_SELECT} WHERE a.registration_number = ? LIMIT 1`, [
    registrationNumber,
  ]);
  return rows[0] || null;
}

export async function getNextSequenceForYear(year, conn = pool) {
  const prefix = `REG-${year}-%`;
  const [rows] = await conn.execute(
    `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(registration_number, '-', -1) AS UNSIGNED)), 0) AS max_seq
     FROM applications
     WHERE registration_number LIKE ?`,
    [prefix],
  );
  return Number(rows[0]?.max_seq || 0) + 1;
}

export async function createApplication(
  { userId, registrationNumber, academicYear, applicantName, phone },
  conn = pool,
) {
  const [result] = await conn.execute(
    `INSERT INTO applications (
       user_id,
       registration_number,
       academic_year,
       applicant_name,
       phone,
       home_address,
       application_status,
       revision_notes
     ) VALUES (?, ?, ?, ?, ?, '', 'draft', '')`,
    [userId, registrationNumber, academicYear, applicantName, phone],
  );
  return result.insertId;
}

const ALLOWED_DRAFT_COLUMNS = new Set([
  'applicant_name',
  'phone',
  'nik',
  'nisn',
  'gender',
  'place_of_birth',
  'date_of_birth',
  'home_address',
  'father_name',
  'father_job',
  'mother_name',
  'parent_phone',
  'school_origin',
  'school_npsn',
  'graduation_year',
  'track',
  'average_score',
]);

export async function updateDraftById(id, columnValues, conn = pool) {
  const entries = Object.entries(columnValues).filter(([col]) => ALLOWED_DRAFT_COLUMNS.has(col));
  if (entries.length === 0) {
    return;
  }

  const setClause = entries.map(([col]) => `${col} = ?`).join(', ');
  const params = entries.map(([, val]) => val);
  params.push(id);

  await conn.execute(`UPDATE applications SET ${setClause} WHERE id = ?`, params);
}

export async function updateStatusToSubmitted(id, conn = pool) {
  await conn.execute(
    `UPDATE applications
     SET application_status = 'submitted',
         revision_notes = ''
     WHERE id = ?`,
    [id],
  );
}

export async function getDashboardStats(conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       COUNT(*) AS total_applicants,
       COALESCE(SUM(CASE WHEN application_status IN ('submitted', 'under_review') THEN 1 ELSE 0 END), 0) AS waiting_verification,
       COALESCE(SUM(CASE WHEN application_status = 'needs_revision' THEN 1 ELSE 0 END), 0) AS needs_revision,
       COALESCE(SUM(CASE WHEN application_status = 'accepted' THEN 1 ELSE 0 END), 0) AS accepted
     FROM applications`,
  );
  return rows[0];
}

export async function getRecentApplicants(limit = 5, conn = pool) {
  const safeLimit = Number.parseInt(limit, 10) || 5;
  const [rows] = await conn.execute(
    `SELECT
       a.registration_number,
       a.applicant_name,
       u.email,
       a.phone,
       a.school_origin,
       a.track,
       a.average_score,
       a.application_status,
       a.created_at
     FROM applications a
     INNER JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC
     LIMIT ?`,
    [safeLimit],
  );
  return rows;
}

export async function findPaginatedApplicants({ search, status, track, page = 1, limit = 20 }, conn = pool) {
  const conditions = [];
  const params = [];

  if (search) {
    const likePattern = `%${search}%`;
    conditions.push(
      '(a.applicant_name LIKE ? OR a.registration_number LIKE ? OR a.school_origin LIKE ? OR a.phone LIKE ?)',
    );
    params.push(likePattern, likePattern, likePattern, likePattern);
  }

  if (status) {
    conditions.push('a.application_status = ?');
    params.push(status);
  }

  if (track) {
    conditions.push('a.track = ?');
    params.push(track);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 20));
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [countRows] = await conn.execute(
    `SELECT COUNT(*) AS total FROM applications a ${whereClause}`,
    params,
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await conn.execute(
    `SELECT
       a.registration_number,
       a.applicant_name,
       u.email,
       a.phone,
       a.school_origin,
       a.track,
       a.average_score,
       a.application_status,
       a.created_at
     FROM applications a
     INNER JOIN users u ON u.id = a.user_id
     ${whereClause}
     ORDER BY a.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset],
  );

  return { rows, total, page: safePage, limit: safeLimit };
}

export async function updateStatusAndRevisionNotes(id, { status, revisionNotes = '' }, conn = pool) {
  await conn.execute(
    `UPDATE applications
     SET application_status = ?,
         revision_notes = ?
     WHERE id = ?`,
    [status, revisionNotes, id],
  );
}

export async function findForReport(type = 'all', conn = pool) {
  let whereClause = '';
  if (type === 'accepted') {
    whereClause = "WHERE a.application_status = 'accepted'";
  } else if (type === 'needs_revision') {
    whereClause = "WHERE a.application_status = 'needs_revision'";
  } else if (type === 'waiting') {
    whereClause = "WHERE a.application_status IN ('submitted', 'under_review')";
  }

  const [rows] = await conn.execute(
    `SELECT
       a.registration_number,
       a.applicant_name,
       u.email,
       a.phone,
       a.nik,
       a.nisn,
       a.gender,
       a.school_origin,
       a.track,
       a.average_score,
       a.application_status,
       a.revision_notes,
       a.created_at
     FROM applications a
     INNER JOIN users u ON u.id = a.user_id
     ${whereClause}
     ORDER BY a.created_at DESC`,
  );
  return rows;
}
