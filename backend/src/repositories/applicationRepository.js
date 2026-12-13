import { pool } from '../config/database.js';

export const applicationRepository = {
  async findByUserId(userId, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT a.*, u.email
       FROM applications a
       JOIN users u ON u.id = a.user_id
       WHERE a.user_id = ?
       LIMIT 1`,
      [userId]
    );
    return rows[0] || null;
  },

  async findByRegistrationNumber(regNo, conn = pool, { forUpdate = false } = {}) {
    const lockClause = forUpdate ? ' FOR UPDATE' : '';
    const [rows] = await conn.execute(
      `SELECT a.*, u.email
       FROM applications a
       JOIN users u ON u.id = a.user_id
       WHERE UPPER(a.registration_number) = UPPER(?)
       LIMIT 1${lockClause}`,
      [regNo]
    );
    return rows[0] || null;
  },

  async findByIdentifier(identifier, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT a.*, u.id AS uid, u.email, u.password_hash, u.full_name, u.phone AS user_phone, u.user_role, u.is_active
       FROM applications a
       JOIN users u ON u.id = a.user_id
       WHERE LOWER(u.email) = LOWER(?)
          OR a.phone = ?
          OR UPPER(a.registration_number) = UPPER(?)
       LIMIT 1`,
      [identifier, identifier, identifier]
    );
    return rows[0] || null;
  },

  async getNextSequenceNumber(conn = pool) {
    const [rows] = await conn.execute('SELECT COALESCE(MAX(id), 0) + 38 AS next_seq FROM applications');
    return Number(rows[0]?.next_seq || 43);
  },

  async createApplication({ userId, registrationNumber, academicYear, name, phone }, conn = pool) {
    const [result] = await conn.execute(
      `INSERT INTO applications (
        user_id, registration_number, academic_year, applicant_name, phone,
        home_address, track, average_score, application_status, revision_notes
      ) VALUES (?, ?, ?, ?, ?, '', 'MIPA', 0.00, 'draft', '')`,
      [userId, registrationNumber, academicYear, name, phone]
    );
    return result.insertId;
  },

  async updateFields(regNo, updates, conn = pool) {
    const allowedColumns = {
      name: 'applicant_name',
      phone: 'phone',
      nik: 'nik',
      nisn: 'nisn',
      gender: 'gender',
      pob: 'place_of_birth',
      dob: 'date_of_birth',
      address: 'home_address',
      fatherName: 'father_name',
      fatherJob: 'father_job',
      motherName: 'mother_name',
      parentPhone: 'parent_phone',
      schoolOrigin: 'school_origin',
      schoolNpsn: 'school_npsn',
      gradYear: 'graduation_year',
      track: 'track',
    };

    const setClauses = [];
    const params = [];

    for (const [key, value] of Object.entries(updates)) {
      const col = allowedColumns[key];
      if (!col) continue;
      setClauses.push(`${col} = ?`);
      if (key === 'gradYear') {
        params.push(value ? Number(value) : null);
      } else if (['nik', 'nisn', 'schoolNpsn', 'dob'].includes(key)) {
        params.push(value === '' ? null : value);
      } else {
        params.push(value);
      }
    }

    if (setClauses.length === 0) return;

    params.push(regNo);
    await conn.execute(
      `UPDATE applications SET ${setClauses.join(', ')} WHERE registration_number = ?`,
      params
    );
  },

  async updateStatus(id, { status, revisionNotes = null }, conn = pool) {
    if (revisionNotes !== null) {
      await conn.execute(
        'UPDATE applications SET application_status = ?, revision_notes = ? WHERE id = ?',
        [status, revisionNotes, id]
      );
    } else {
      await conn.execute(
        'UPDATE applications SET application_status = ? WHERE id = ?',
        [status, id]
      );
    }
  },

  async findAll({ search = '', status = '', track = '', page = 1, limit = 100 } = {}, conn = pool) {
    const whereClauses = [];
    const params = [];

    if (search) {
      whereClauses.push('(a.applicant_name LIKE ? OR a.registration_number LIKE ? OR a.school_origin LIKE ? OR a.phone LIKE ?)');
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    if (status) {
      whereClauses.push('a.application_status = ?');
      params.push(status);
    }

    if (track) {
      whereClauses.push('a.track = ?');
      params.push(track);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const offset = (Math.max(1, Number(page)) - 1) * Number(limit);

    const [countRows] = await conn.execute(
      `SELECT COUNT(*) AS total FROM applications a ${whereSql}`,
      params
    );

    const [rows] = await conn.execute(
      `SELECT a.*, u.email
       FROM applications a
       JOIN users u ON u.id = a.user_id
       ${whereSql}
       ORDER BY a.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(Number(limit)), String(offset)]
    );

    return {
      rows,
      total: Number(countRows[0]?.total || 0),
    };
  },
};
