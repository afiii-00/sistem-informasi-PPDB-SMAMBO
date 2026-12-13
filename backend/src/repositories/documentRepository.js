import { pool } from '../config/database.js';

const DEFAULT_DOCS = [
  { docType: 'kk', docLabel: 'Kartu Keluarga' },
  { docType: 'akta', docLabel: 'Akta Kelahiran' },
  { docType: 'skl', docLabel: 'Ijazah / SKL SMP' },
  { docType: 'foto', docLabel: 'Pas Foto 3x4' },
];

export const documentRepository = {
  async createDefaultSlots(applicationId, conn = pool) {
    for (const doc of DEFAULT_DOCS) {
      await conn.execute(
        `INSERT INTO application_documents (
          application_id, doc_type, doc_label, is_required, doc_status, review_notes
        ) VALUES (?, ?, ?, 1, 'missing', '')`,
        [applicationId, doc.docType, doc.docLabel]
      );
    }
  },

  async findByApplicationId(applicationId, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT id, application_id, doc_type, doc_label, is_required, original_file_name,
              storage_path, doc_status, review_notes, uploaded_at, reviewed_at, reviewed_by
       FROM application_documents
       WHERE application_id = ?
       ORDER BY FIELD(doc_type, 'kk', 'akta', 'skl', 'foto')`,
      [applicationId]
    );
    return rows;
  },

  async findOneByAppAndType(applicationId, docType, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT id, application_id, doc_type, doc_label, original_file_name, storage_path, doc_status
       FROM application_documents
       WHERE application_id = ? AND doc_type = ?
       LIMIT 1`,
      [applicationId, docType]
    );
    return rows[0] || null;
  },

  async findByApplicationIds(applicationIds, conn = pool) {
    if (!applicationIds.length) return [];
    const placeholders = applicationIds.map(() => '?').join(', ');
    const [rows] = await conn.execute(
      `SELECT id, application_id, doc_type, doc_label, is_required, original_file_name,
              storage_path, doc_status, review_notes, uploaded_at, reviewed_at, reviewed_by
       FROM application_documents
       WHERE application_id IN (${placeholders})
       ORDER BY FIELD(doc_type, 'kk', 'akta', 'skl', 'foto')`,
      applicationIds
    );
    return rows;
  },

  async upsertUpload(applicationId, docType, { fileName, storagePath }, conn = pool) {
    await conn.execute(
      `UPDATE application_documents
       SET original_file_name = ?, storage_path = ?, doc_status = 'pending',
           review_notes = '', uploaded_at = NOW()
       WHERE application_id = ? AND doc_type = ?`,
      [fileName, storagePath, applicationId, docType]
    );
    const [rows] = await conn.execute(
      'SELECT * FROM application_documents WHERE application_id = ? AND doc_type = ? LIMIT 1',
      [applicationId, docType]
    );
    return rows[0] || null;
  },

  async updateReviewStatus(applicationId, docType, { status, reviewNotes = '', reviewedBy }, conn = pool) {
    await conn.execute(
      `UPDATE application_documents
       SET doc_status = ?, review_notes = ?, reviewed_at = NOW(), reviewed_by = ?
       WHERE application_id = ? AND doc_type = ?`,
      [status, reviewNotes, reviewedBy, applicationId, docType]
    );
    const [rows] = await conn.execute(
      'SELECT * FROM application_documents WHERE application_id = ? AND doc_type = ? LIMIT 1',
      [applicationId, docType]
    );
    return rows[0] || null;
  },

  async approveAllValid(applicationId, reviewedBy, conn = pool) {
    await conn.execute(
      `UPDATE application_documents
       SET doc_status = 'valid', review_notes = '', reviewed_at = NOW(), reviewed_by = ?
       WHERE application_id = ?`,
      [reviewedBy, applicationId]
    );
  },

  async countUploadedRequired(applicationId, conn = pool) {
    const [rows] = await conn.execute(
      `SELECT COUNT(*) AS uploaded_count
       FROM application_documents
       WHERE application_id = ? AND doc_status <> 'missing' AND original_file_name IS NOT NULL`,
      [applicationId]
    );
    return Number(rows[0]?.uploaded_count || 0);
  },
};
