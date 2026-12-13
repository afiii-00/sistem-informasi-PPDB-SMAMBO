import { pool } from '../config/database.js';

const DEFAULT_DOCUMENT_TYPES = [
  { docType: 'kk', docLabel: 'Kartu Keluarga' },
  { docType: 'akta', docLabel: 'Akta Kelahiran' },
  { docType: 'skl', docLabel: 'Ijazah / SKL SMP' },
  { docType: 'foto', docLabel: 'Pas Foto 3x4' },
];

export async function createDefaultDocuments(applicationId, conn = pool) {
  for (const doc of DEFAULT_DOCUMENT_TYPES) {
    await conn.execute(
      `INSERT INTO application_documents (
         application_id,
         doc_type,
         doc_label,
         is_required,
         doc_status,
         review_notes
       ) VALUES (?, ?, ?, 1, 'missing', '')`,
      [applicationId, doc.docType, doc.docLabel],
    );
  }
}

export async function findByApplicationId(applicationId, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       id,
       application_id,
       doc_type,
       doc_label,
       is_required,
       original_file_name,
       storage_path,
       doc_status,
       review_notes,
       uploaded_at,
       reviewed_at,
       reviewed_by
     FROM application_documents
     WHERE application_id = ?
     ORDER BY FIELD(doc_type, 'kk', 'akta', 'skl', 'foto')`,
    [applicationId],
  );
  return rows;
}

export async function findByApplicationAndDocType(applicationId, docType, conn = pool) {
  const [rows] = await conn.execute(
    `SELECT
       id,
       application_id,
       doc_type,
       doc_label,
       is_required,
       original_file_name,
       storage_path,
       doc_status,
       review_notes,
       uploaded_at
     FROM application_documents
     WHERE application_id = ? AND doc_type = ?
     LIMIT 1`,
    [applicationId, docType],
  );
  return rows[0] || null;
}

export async function updateUploadedDocument(
  applicationId,
  docType,
  { originalFileName, storagePath },
  conn = pool,
) {
  await conn.execute(
    `UPDATE application_documents
     SET original_file_name = ?,
         storage_path = ?,
         doc_status = 'pending',
         review_notes = '',
         uploaded_at = NOW(),
         reviewed_at = NULL,
         reviewed_by = NULL
     WHERE application_id = ? AND doc_type = ?`,
    [originalFileName, storagePath, applicationId, docType],
  );

  return findByApplicationAndDocType(applicationId, docType, conn);
}

export async function reviewSingleDocument(
  applicationId,
  docType,
  { status, reviewNotes = '', reviewedBy },
  conn = pool,
) {
  await conn.execute(
    `UPDATE application_documents
     SET doc_status = ?,
         review_notes = ?,
         reviewed_at = NOW(),
         reviewed_by = ?
     WHERE application_id = ? AND doc_type = ?`,
    [status, reviewNotes, reviewedBy, applicationId, docType],
  );
  return findByApplicationAndDocType(applicationId, docType, conn);
}

export async function approveAllByApplicationId(applicationId, reviewedBy, conn = pool) {
  await conn.execute(
    `UPDATE application_documents
     SET doc_status = 'valid',
         review_notes = '',
         reviewed_at = NOW(),
         reviewed_by = ?
     WHERE application_id = ?`,
    [reviewedBy, applicationId],
  );
}
