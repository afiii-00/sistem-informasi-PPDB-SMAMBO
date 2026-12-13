import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);
const ALLOWED_DOC_TYPES = new Set(['kk', 'akta', 'skl', 'foto']);
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const regNo = String(req.params.registrationNumber || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '');
    const docType = String(req.params.docType || 'other').replace(/[^a-zA-Z0-9_-]/g, '');
    const targetDir = path.join(UPLOADS_ROOT, regNo, docType);

    fs.mkdirSync(targetDir, { recursive: true });
    cb(null, targetDir);
  },
  filename(req, file, cb) {
    const safeOriginal = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeOriginal}`);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(new AppError('Format berkas harus PDF, JPG, atau PNG', 400, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

/**
 * Middleware to validate docType param and handle single-file upload on field "file".
 */
export function uploadSingleDocument(req, res, next) {
  const { docType } = req.params;
  if (!ALLOWED_DOC_TYPES.has(docType)) {
    return next(new AppError('Tipe dokumen tidak valid. Gunakan: kk, akta, skl, atau foto', 400, 'INVALID_DOC_TYPE'));
  }

  upload.single('file')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('Ukuran berkas maksimal 2 MB', 400, 'FILE_TOO_LARGE'));
      }
      return next(new AppError(`Gagal mengunggah berkas: ${err.message}`, 400, 'UPLOAD_ERROR'));
    }

    return next(err);
  });
}
