import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const uploadDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const regNo = (req.params.registrationNumber || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '');
    const docType = (req.params.docType || 'doc').replace(/[^a-zA-Z0-9_-]/g, '');
    const targetDir = path.join(uploadDir, regNo, docType);
    fs.mkdirSync(targetDir, { recursive: true });
    cb(null, targetDir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

export const uploadDocumentFile = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new AppError('File harus berformat PDF, JPG, atau PNG.', 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('file');
