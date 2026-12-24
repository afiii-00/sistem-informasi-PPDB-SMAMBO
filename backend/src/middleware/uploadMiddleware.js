import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const uploadDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const VALID_DOC_TYPES = ['kk', 'akta', 'skl', 'foto'];

// Allowed extension -> accepted MIME types + magic-byte check.
const FILE_RULES = {
  '.pdf': { mimes: ['application/pdf'], magic: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  '.png': { mimes: ['image/png'], magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  '.jpg': { mimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'], magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  '.jpeg': { mimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'], magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
};

const INVALID_TYPE_MESSAGE = 'File harus berformat PDF, JPG, atau PNG.';

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const regNo = String(req.params.registrationNumber || '');
    const docType = String(req.params.docType || '');
    if (!/^REG-\d{4}-\d{4,}$/.test(regNo) || !VALID_DOC_TYPES.includes(docType)) {
      return cb(new AppError('Tipe dokumen atau nomor pendaftaran tidak valid.', 400, 'INVALID_DOC_TYPE'));
    }
    const targetDir = path.join(uploadDir, regNo, docType);
    fs.mkdirSync(targetDir, { recursive: true });
    return cb(null, targetDir);
  },
  filename: (_req, file, cb) => {
    // Never trust the client filename on disk: random name + validated extension only.
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const multerUpload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const rule = FILE_RULES[ext];
    // Reject double extensions such as "evil.php.pdf" / "evil.pdf.html".
    const baseHasExtraExt = /\.(php\d?|phtml|html?|svg|js|mjs|exe|bat|cmd|sh|jsp|aspx?)(\.|$)/i.test(file.originalname || '');
    if (!rule || !rule.mimes.includes(file.mimetype) || baseHasExtraExt) {
      return cb(new AppError(INVALID_TYPE_MESSAGE, 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('file');

function verifyMagicBytes(file) {
  const ext = path.extname(file.filename).toLowerCase();
  const rule = FILE_RULES[ext];
  const fd = fs.openSync(file.path, 'r');
  try {
    const header = Buffer.alloc(8);
    fs.readSync(fd, header, 0, 8, 0);
    return Boolean(rule && rule.magic(header));
  } finally {
    fs.closeSync(fd);
  }
}

/** Cleans the client filename for display/storage in DB (not used on disk). */
function sanitizeDisplayName(name) {
  const cleaned = String(name || 'berkas')
    .replace(/[/\\]/g, '_')
    .replace(/[^\w.\- ()]/g, '_')
    .replace(/^\.+/, '')
    .slice(-120);
  return cleaned || 'berkas';
}

export function uploadDocumentFile(req, res, next) {
  multerUpload(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next();
    try {
      if (!verifyMagicBytes(req.file)) {
        fs.rmSync(req.file.path, { force: true });
        return next(new AppError(`${INVALID_TYPE_MESSAGE} Isi file tidak sesuai dengan ekstensinya.`, 400, 'INVALID_FILE_CONTENT'));
      }
      req.file.originalname = sanitizeDisplayName(req.file.originalname);
      return next();
    } catch (e) {
      if (req.file?.path) fs.rmSync(req.file.path, { force: true });
      return next(e);
    }
  });
}
