import { withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { generateMessageCode } from '../utils/regNumber.js';
import { applicationRepository } from '../repositories/applicationRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { whatsappLogRepository } from '../repositories/whatsappLogRepository.js';
import { auditLogRepository } from '../repositories/auditLogRepository.js';
import { whatsappService } from './whatsappService.js';

const VALID_DOC_TYPES = ['kk', 'akta', 'skl', 'foto'];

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
      storagePath: d.storage_path || null,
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

  async updateApplication(regNo, userId, updates) {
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
