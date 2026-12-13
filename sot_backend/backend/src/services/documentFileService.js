import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as documentRepository from '../repositories/documentRepository.js';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '../..');
const UPLOADS_ROOT = path.resolve(BACKEND_ROOT, 'uploads');
const VALID_DOC_TYPES = new Set(['kk', 'akta', 'skl', 'foto']);

/**
 * Resolves and validates a stored document file path for streaming to an authorized user.
 */
export async function getDocumentFile({ registrationNumber, docType, requester }) {
  if (!VALID_DOC_TYPES.has(docType)) {
    throw new AppError('Tipe dokumen tidak valid', 400, 'INVALID_DOC_TYPE');
  }

  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftaran tidak ditemukan', 404, 'NOT_FOUND');
  }

  if (requester.role === 'applicant' && Number(app.user_id) !== Number(requester.id)) {
    throw new AppError('Anda tidak memiliki izin untuk mengakses berkas ini', 403, 'FORBIDDEN');
  }

  const doc = await documentRepository.findByApplicationAndDocType(app.id, docType);
  if (!doc || !doc.storage_path) {
    throw new AppError('Berkas dokumen belum diunggah', 404, 'NOT_FOUND');
  }

  const resolvedPath = path.resolve(BACKEND_ROOT, doc.storage_path);
  if (!resolvedPath.startsWith(`${UPLOADS_ROOT}${path.sep}`)) {
    throw new AppError('Lokasi berkas tidak valid', 400, 'INVALID_FILE_PATH');
  }

  if (!fs.existsSync(resolvedPath)) {
    throw new AppError('File fisik dokumen tidak ditemukan di server', 404, 'FILE_NOT_FOUND');
  }

  return {
    filePath: resolvedPath,
    fileName: doc.original_file_name || path.basename(resolvedPath),
  };
}
