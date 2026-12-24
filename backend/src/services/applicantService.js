import { withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { generateMessageCode } from '../utils/regNumber.js';
import { applicationRepository } from '../repositories/applicationRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { whatsappLogRepository } from '../repositories/whatsappLogRepository.js';
import { auditLogRepository } from '../repositories/auditLogRepository.js';
import { whatsappService } from './whatsappService.js';
import { Validator, PHONE_RE, normalizePhone, isValidDateString } from '../utils/validators.js';

const VALID_DOC_TYPES = ['kk', 'akta', 'skl', 'foto'];

const TEXT_FIELDS = {
  name: { label: 'Nama lengkap', max: 100 },
  pob: { label: 'Tempat lahir', max: 100 },
  address: { label: 'Alamat', max: 500 },
  fatherName: { label: 'Nama ayah', max: 100 },
  fatherJob: { label: 'Pekerjaan ayah', max: 100 },
  motherName: { label: 'Nama ibu', max: 100 },
  schoolOrigin: { label: 'Asal sekolah', max: 150 },
};

/**
 * Validates a (possibly partial) draft update. Drafts may be incomplete, so NIK/NISN only need
 * to be digits within length here; exact length is enforced on final submit.
 */
function validateApplicationUpdate(updates) {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new AppError('Data formulir tidak valid.', 400, 'VALIDATION_ERROR');
  }
  const v = new Validator();
  const clean = {};

  for (const [key, cfg] of Object.entries(TEXT_FIELDS)) {
    if (updates[key] === undefined) continue;
    const val = v.string(key, updates[key], { max: cfg.max, label: cfg.label, noHtml: true, required: key === 'name' });
    if (val !== undefined) clean[key] = val;
  }

  const digitField = (key, label, maxLen) => {
    if (updates[key] === undefined) return;
    const val = updates[key] === null ? '' : updates[key];
    if (typeof val !== 'string' && typeof val !== 'number') return v.add(key, `${label} tidak valid.`);
    const s = String(val).trim();
    if (s && !new RegExp(`^\\d{1,${maxLen}}$`).test(s)) return v.add(key, `${label} hanya boleh angka, maksimal ${maxLen} digit.`);
    clean[key] = s;
  };
  digitField('nik', 'NIK', 16);
  digitField('nisn', 'NISN', 10);
  digitField('schoolNpsn', 'NPSN', 8);

  if (updates.gender !== undefined) {
    if (![null, '', 'L', 'P'].includes(updates.gender)) v.add('gender', 'Jenis kelamin harus L atau P.');
    else clean.gender = updates.gender || null;
  }
  if (updates.track !== undefined) {
    if (!['MIPA', 'IPS'].includes(updates.track)) v.add('track', 'Jurusan harus MIPA atau IPS.');
    else clean.track = updates.track;
  }
  if (updates.dob !== undefined) {
    const dob = updates.dob ?? '';
    if (dob !== '' && !isValidDateString(dob)) v.add('dob', 'Tanggal lahir harus format YYYY-MM-DD yang valid.');
    else if (dob && (dob < '1990-01-01' || dob > new Date().toISOString().slice(0, 10))) v.add('dob', 'Tanggal lahir di luar rentang yang wajar.');
    else clean.dob = dob;
  }
  if (updates.gradYear !== undefined) {
    const gy = String(updates.gradYear ?? '').trim();
    if (gy && !/^(19|20)\d{2}$/.test(gy)) v.add('gradYear', 'Tahun lulus harus 4 digit.');
    else clean.gradYear = gy;
  }
  for (const key of ['phone', 'parentPhone']) {
    if (updates[key] === undefined) continue;
    const raw = updates[key] === null ? '' : updates[key];
    if (typeof raw !== 'string') { v.add(key, 'Nomor telepon tidak valid.'); continue; }
    const p = normalizePhone(raw.trim());
    if (p && !PHONE_RE.test(p)) v.add(key, 'Nomor telepon harus nomor Indonesia yang valid (contoh: 081234567890).');
    else if (key === 'phone' && !p) v.add(key, 'Nomor WhatsApp wajib diisi.');
    else clean[key] = p;
  }

  v.throwIfAny('Data formulir tidak valid.');
  return clean;
}

export function mapApplicationWithDocs(row, docs = []) {
  if (!row) return null;
  return {
    id: row.registration_number,
    registrationNumber: row.registration_number,
    databaseId: row.id,
    userId: row.user_id,
    name: row.applicant_name,
    email: row.email || '',
    phone: row.phone,
    nik: row.nik || '',
    nisn: row.nisn || '',
    gender: row.gender,
    pob: row.place_of_birth,
    dob: row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : '',
    address: row.home_address,
    fatherName: row.father_name,
    fatherJob: row.father_job,
    motherName: row.mother_name,
    parentPhone: row.parent_phone,
    schoolOrigin: row.school_origin,
    schoolNpsn: row.school_npsn || '',
    gradYear: row.graduation_year ? String(row.graduation_year) : '',
    track: row.track,
    avgScore: Number(row.average_score || 0),
    status: row.application_status,
    revisionNotes: row.revision_notes || '',
    createdAt: row.created_at,
    documents: docs.map((d) => ({
      id: d.doc_type,
      name: d.doc_label,
      required: Boolean(d.is_required),
      fileName: d.original_file_name || null,
      status: d.doc_status,
      uploadedAt: d.uploaded_at || null,
      revisionNotes: d.review_notes || '',
    })),
  };
}

export const applicantService = {
  async getMyApplication(userId) {
    const app = await applicationRepository.findByUserId(userId);
    if (!app) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
    }
    const docs = await documentRepository.findByApplicationId(app.id);
    return mapApplicationWithDocs(app, docs);
  },

  async getByRegistrationNumber(regNo, user) {
    const app = await applicationRepository.findByRegistrationNumber(regNo);
    if (!app) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
    }
    if (user.role !== 'admin' && app.user_id !== user.id) {
      throw new AppError('Anda tidak berhak mengakses pendaftaran ini.', 403, 'FORBIDDEN');
    }
    const docs = await documentRepository.findByApplicationId(app.id);
    return mapApplicationWithDocs(app, docs);
  },

  async updateApplication(regNo, userId, rawUpdates) {
    const updates = validateApplicationUpdate(rawUpdates);
    return withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Data pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (app.user_id !== userId) {
        throw new AppError('Anda tidak berhak mengubah pendaftaran ini.', 403, 'FORBIDDEN');
      }
      if (!['draft', 'needs_revision'].includes(app.application_status)) {
        throw new AppError('Formulir hanya dapat diubah saat status draft atau perlu perbaikan.', 422, 'INVALID_STATUS');
      }

      await applicationRepository.updateFields(app.registration_number, updates, conn);

      await auditLogRepository.create(
        {
          actorUserId: userId,
          actorLabel: 'Calon Siswa',
          actionDescription: `Pembaruan data formulir: ${updates.name || app.applicant_name} (${app.registration_number})`,
          entityType: 'application',
          entityCode: app.registration_number,
        },
        conn
      );

      const updated = await applicationRepository.findByRegistrationNumber(app.registration_number, conn);
      const docs = await documentRepository.findByApplicationId(updated.id, conn);
      return mapApplicationWithDocs(updated, docs);
    });
  },

  async uploadDocument(regNo, docType, userId, file) {
    if (!VALID_DOC_TYPES.includes(docType)) {
      throw new AppError('Tipe dokumen tidak valid.', 400, 'INVALID_DOC_TYPE');
    }
    if (!file) {
      throw new AppError('File berkas wajib dipilih.', 400, 'FILE_REQUIRED');
    }

    return withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Data pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (app.user_id !== userId) {
        throw new AppError('Anda tidak berhak mengunggah berkas ke pendaftaran ini.', 403, 'FORBIDDEN');
      }

      const relativePath = `uploads/${app.registration_number}/${docType}/${file.filename}`;
      await documentRepository.upsertUpload(
        app.id,
        docType,
        { fileName: file.originalname, storagePath: relativePath },
        conn
      );

      await auditLogRepository.create(
        {
          actorUserId: userId,
          actorLabel: 'Calon Siswa',
          actionDescription: `Mengunggah dokumen ${docType.toUpperCase()} (${file.originalname}) untuk ${app.registration_number}`,
          entityType: 'application',
          entityCode: app.registration_number,
          details: { docType, fileName: file.originalname },
        },
        conn
      );

      const docs = await documentRepository.findByApplicationId(app.id, conn);
      return mapApplicationWithDocs(app, docs);
    });
  },

  async submitRegistration(regNo, userId) {
    const result = await withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (app.user_id !== userId) {
        throw new AppError('Anda tidak berhak mengajukan pendaftaran ini.', 403, 'FORBIDDEN');
      }
      if (!['draft', 'needs_revision'].includes(app.application_status)) {
        throw new AppError('Pendaftaran tidak dapat diajukan pada status ini.', 422, 'INVALID_STATUS');
      }

      const nikValid = /^[0-9]{16}$/.test(app.nik || '');
      const nisnValid = /^[0-9]{10}$/.test(app.nisn || '');
      if (!app.applicant_name || !nikValid || !nisnValid || !app.school_origin) {
        throw new AppError(
          'Lengkapi nama lengkap, NIK (16 digit), NISN (10 digit), dan asal sekolah sebelum mengajukan pendaftaran.',
          422,
          'INCOMPLETE_FORM'
        );
      }

      await applicationRepository.updateStatus(app.id, { status: 'submitted', revisionNotes: '' }, conn);

      await auditLogRepository.create(
        {
          actorUserId: userId,
          actorLabel: 'Calon Siswa',
          actionDescription: `Pengajuan formulir & berkas final oleh ${app.applicant_name} (${app.registration_number})`,
          entityType: 'application',
          entityCode: app.registration_number,
        },
        conn
      );

      const messageCode = generateMessageCode();
      const msgContent = `Berkas pendaftaran Anda (${app.registration_number}) telah diserahkan dan saat ini masuk antrean verifikasi panitia PPDB SMA Muhammadiyah Kota Bogor.`;

      await whatsappLogRepository.create(
        {
          messageCode,
          applicationId: app.id,
          recipientPhone: app.phone,
          recipientName: app.applicant_name,
          msgType: 'Konfirmasi Pengajuan Pendaftaran',
          msgContent,
          deliveryStatus: 'queued',
        },
        conn
      );

      const updated = await applicationRepository.findByRegistrationNumber(app.registration_number, conn);
      const docs = await documentRepository.findByApplicationId(updated.id, conn);
      return {
        mapped: mapApplicationWithDocs(updated, docs),
        waPayload: { messageCode, recipientPhone: app.phone, msgContent },
      };
    });

    await whatsappService.dispatchQueuedMessage(result.waPayload);
    return result.mapped;
  },
};
