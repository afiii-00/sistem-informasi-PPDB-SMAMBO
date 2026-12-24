import fs from 'node:fs';
import path from 'node:path';
import { withTransaction } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { generateMessageCode } from '../utils/regNumber.js';
import { sanitizeCsvCell } from '../utils/csvSanitizer.js';
import { applicationRepository } from '../repositories/applicationRepository.js';
import { documentRepository } from '../repositories/documentRepository.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import { whatsappLogRepository } from '../repositories/whatsappLogRepository.js';
import { auditLogRepository } from '../repositories/auditLogRepository.js';
import { announcementRepository } from '../repositories/announcementRepository.js';
import { mapApplicationWithDocs } from './applicantService.js';
import { mapSettings, mapAnnouncement } from './publicService.js';
import { whatsappService } from './whatsappService.js';
import { Validator, EMAIL_RE, isValidDateString, stripTags } from '../utils/validators.js';

const VALID_STATUSES = ['draft', 'submitted', 'under_review', 'needs_revision', 'accepted', 'rejected'];

function validateSettings(payload, current) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Data pengaturan tidak valid.', 400, 'VALIDATION_ERROR');
  }
  // Partial updates are merged with the current values.
  const p = { ...current, ...Object.fromEntries(Object.entries(payload).filter(([, val]) => val !== undefined)) };
  const v = new Validator();

  const out = {
    academicYear: v.string('academicYear', p.academicYear, { required: true, max: 9, label: 'Tahun ajaran' }),
    waveName: v.string('waveName', p.waveName, { required: true, max: 50, label: 'Nama gelombang', noHtml: true }),
    schoolName: v.string('schoolName', p.schoolName, { required: true, max: 150, label: 'Nama sekolah', noHtml: true }),
    schoolAddress: v.string('schoolAddress', p.schoolAddress, { max: 255, label: 'Alamat sekolah', noHtml: true }) || '',
    schoolPhone: v.string('schoolPhone', p.schoolPhone, { max: 30, label: 'Telepon sekolah' }) || '',
    schoolEmail: v.string('schoolEmail', p.schoolEmail, { max: 150, label: 'Email sekolah' }) || '',
    startDate: p.startDate || null,
    endDate: p.endDate || null,
    registrationOpen: p.registrationOpen,
    quota: Number(p.quota),
  };

  if (out.academicYear && !/^\d{4}\/\d{4}$/.test(out.academicYear)) v.add('academicYear', 'Tahun ajaran harus format YYYY/YYYY.');
  if (!Number.isInteger(out.quota) || out.quota < 1 || out.quota > 10000) v.add('quota', 'Kuota harus bilangan bulat 1 - 10000.');
  if (typeof out.registrationOpen !== 'boolean') {
    if ([0, 1, '0', '1', 'true', 'false'].includes(out.registrationOpen)) out.registrationOpen = ['1', 1, 'true'].includes(out.registrationOpen);
    else v.add('registrationOpen', 'Status pendaftaran harus true atau false.');
  }
  if (out.startDate && !isValidDateString(out.startDate)) v.add('startDate', 'Tanggal mulai harus format YYYY-MM-DD yang valid.');
  if (out.endDate && !isValidDateString(out.endDate)) v.add('endDate', 'Tanggal selesai harus format YYYY-MM-DD yang valid.');
  if (out.startDate && out.endDate && isValidDateString(out.startDate) && isValidDateString(out.endDate) && out.startDate > out.endDate) {
    v.add('endDate', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  }
  if (out.schoolEmail && !EMAIL_RE.test(out.schoolEmail)) v.add('schoolEmail', 'Format email sekolah tidak valid.');
  if (out.schoolPhone && !/^[0-9()+\-\s]+$/.test(out.schoolPhone)) v.add('schoolPhone', 'Telepon sekolah hanya boleh angka, spasi, +, -, dan tanda kurung.');

  v.throwIfAny('Pengaturan gagal disimpan.');
  return out;
}

function validateAnnouncement(payload, { partial }) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Data pengumuman tidak valid.', 400, 'VALIDATION_ERROR');
  }
  const v = new Validator();
  const out = {};
  for (const [key, label, max] of [['title', 'Judul pengumuman', 200], ['body', 'Isi pengumuman', 5000]]) {
    if (partial && payload[key] === undefined) continue;
    const val = v.string(key, payload[key], { required: true, max, label });
    if (typeof val === 'string') {
      out[key] = stripTags(val).trim();
      if (!out[key]) v.add(key, `${label} wajib diisi.`);
    }
  }
  for (const key of ['isPinned', 'isPublished']) {
    if (payload[key] === undefined) continue;
    if (typeof payload[key] !== 'boolean') v.add(key, `${key} harus true atau false.`);
    else out[key] = payload[key];
  }
  v.throwIfAny('Pengumuman gagal disimpan.');
  return out;
}

function formatIdDateTime(dateInput) {
  if (!dateInput) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(dateInput));
}

function mapWhatsAppLog(row) {
  return {
    id: row.message_code,
    applicantId: row.registration_number || '',
    recipient: row.recipient_phone,
    name: row.recipient_name || 'Calon Siswa',
    type: row.msg_type,
    content: row.msg_content,
    status: row.delivery_status,
    providerMessageId: row.provider_message_id || null,
    errorMessage: row.error_message || null,
    time: formatIdDateTime(row.sent_at || row.created_at),
    createdAt: row.created_at,
  };
}

function mapAuditLog(row) {
  return {
    id: row.id,
    actor: row.actor_label,
    action: row.action_description,
    entityType: row.entity_type,
    entityCode: row.entity_code,
    time: formatIdDateTime(row.created_at),
    createdAt: row.created_at,
  };
}

async function attachDocumentsToApplications(rows) {
  const ids = rows.map((r) => r.id);
  const allDocs = await documentRepository.findByApplicationIds(ids);
  const docsMap = new Map();
  for (const doc of allDocs) {
    if (!docsMap.has(doc.application_id)) docsMap.set(doc.application_id, []);
    docsMap.get(doc.application_id).push(doc);
  }
  return rows.map((row) => mapApplicationWithDocs(row, docsMap.get(row.id) || []));
}

export const adminService = {
  async getDashboard() {
    const [{ rows }, settings, waLogs] = await Promise.all([
      applicationRepository.findAll({ limit: 500 }),
      settingsRepository.get(),
      whatsappLogRepository.findAll({ limit: 10 }),
    ]);

    const mappedApps = await attachDocumentsToApplications(rows);
    const totalApplicants = mappedApps.length;
    const waitingVerification = mappedApps.filter((a) => ['submitted', 'under_review'].includes(a.status)).length;
    const needsRevision = mappedApps.filter((a) => a.status === 'needs_revision').length;
    const accepted = mappedApps.filter((a) => a.status === 'accepted').length;
    const quota = Number(settings?.quota || 200);
    const quotaPercent = quota > 0 ? Math.min(100, Math.round((totalApplicants / quota) * 100)) : 0;

    return {
      stats: {
        totalApplicants,
        waitingVerification,
        needsRevision,
        accepted,
        quota,
        quotaPercent,
      },
      recentApplicants: mappedApps.slice(0, 5),
      recentWhatsAppLogs: waLogs.map(mapWhatsAppLog).slice(0, 5),
    };
  },

  async listApplicants(rawFilters = {}) {
    const str = (v) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');
    const page = Math.max(1, Math.floor(Number(rawFilters.page) || 1));
    const limit = Math.min(500, Math.max(1, Math.floor(Number(rawFilters.limit) || 100)));
    const status = str(rawFilters.status);
    const track = str(rawFilters.track);
    const filters = {
      search: str(rawFilters.search),
      status: VALID_STATUSES.includes(status) ? status : '',
      track: ['MIPA', 'IPS'].includes(track) ? track : '',
      page,
      limit,
    };
    const { rows, total } = await applicationRepository.findAll(filters);
    const items = await attachDocumentsToApplications(rows);
    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async getApplicantDetail(regNo) {
    const app = await applicationRepository.findByRegistrationNumber(regNo);
    if (!app) {
      throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
    }
    const docs = await documentRepository.findByApplicationId(app.id);
    return mapApplicationWithDocs(app, docs);
  },

  async getDocumentFile(regNo, docType) {
    const app = await applicationRepository.findByRegistrationNumber(regNo);
    if (!app) {
      throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
    }

    const doc = await documentRepository.findOneByAppAndType(app.id, docType);
    if (!doc || doc.doc_status === 'missing' || !doc.storage_path) {
      throw new AppError('Berkas belum diunggah oleh calon siswa.', 404, 'DOCUMENT_NOT_UPLOADED');
    }

    const fullPath = path.resolve(process.cwd(), doc.storage_path);
    const uploadsRoot = path.resolve(process.cwd(), 'uploads') + path.sep;
    if (!fullPath.startsWith(uploadsRoot)) {
      throw new AppError('Lokasi berkas tidak valid.', 400, 'INVALID_FILE_PATH');
    }
    if (!fs.existsSync(fullPath)) {
      throw new AppError(
        'File fisik berkas demo belum tersedia di server. Silakan unggah ulang berkas pada akun siswa.',
        404,
        'FILE_NOT_FOUND'
      );
    }

    const ext = path.extname(doc.original_file_name || fullPath).toLowerCase();
    const mimeType =
      ext === '.pdf'
        ? 'application/pdf'
        : ext === '.png'
          ? 'image/png'
          : ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : 'application/octet-stream';

    return {
      fullPath,
      fileName: doc.original_file_name || `${docType}${ext}`,
      mimeType,
    };
  },

  async verifySingleDocument(regNo, docType, { status, reviewNotes = '' }, adminUser) {
    if (!['valid', 'invalid'].includes(status)) {
      throw new AppError('Status dokumen harus valid atau invalid.', 400, 'INVALID_DOC_STATUS');
    }

    return withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }

      const updatedDoc = await documentRepository.updateReviewStatus(
        app.id,
        docType,
        { status, reviewNotes, reviewedBy: adminUser.id },
        conn
      );
      if (!updatedDoc) {
        throw new AppError('Dokumen tidak ditemukan.', 404, 'DOCUMENT_NOT_FOUND');
      }

      await auditLogRepository.create(
        {
          actorUserId: adminUser.id,
          actorLabel: `Panitia PPDB (${adminUser.email})`,
          actionDescription: `Memverifikasi dokumen ${docType.toUpperCase()} milik ${app.registration_number} menjadi ${status.toUpperCase()}`,
          entityType: 'application',
          entityCode: app.registration_number,
        },
        conn
      );

      return {
        id: updatedDoc.doc_type,
        name: updatedDoc.doc_label,
        status: updatedDoc.doc_status,
        reviewNotes: updatedDoc.review_notes,
      };
    });
  },

  async approveAllDocuments(regNo, adminUser) {
    const result = await withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }

      const uploadedCount = await documentRepository.countUploadedRequired(app.id, conn);
      if (uploadedCount < 4) {
        throw new AppError('Empat jenis dokumen wajib belum lengkap diunggah.', 422, 'DOCUMENTS_INCOMPLETE');
      }

      await documentRepository.approveAllValid(app.id, adminUser.id, conn);
      await applicationRepository.updateStatus(app.id, { status: 'under_review', revisionNotes: '' }, conn);

      await auditLogRepository.create(
        {
          actorUserId: adminUser.id,
          actorLabel: 'Panitia PPDB',
          actionDescription: `Seluruh dokumen ${app.applicant_name} (${app.registration_number}) ditandai lengkap dan valid.`,
          entityType: 'application',
          entityCode: app.registration_number,
        },
        conn
      );

      const messageCode = generateMessageCode();
      const msgContent = `Kabar baik! Seluruh dokumen persyaratan pendaftaran Anda (${app.registration_number}) telah diverifikasi lengkap dan valid oleh panitia.`;

      await whatsappLogRepository.create(
        {
          messageCode,
          applicationId: app.id,
          recipientPhone: app.phone,
          recipientName: app.applicant_name,
          msgType: 'Status Verifikasi Berkas',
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

  async requestRevision(regNo, notes, adminUser) {
    if (!notes || !String(notes).trim()) {
      throw new AppError('Catatan revisi wajib diisi.', 400, 'REVISION_NOTES_REQUIRED');
    }
    const cleanNotes = String(notes).trim();

    const result = await withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }

      await applicationRepository.updateStatus(app.id, { status: 'needs_revision', revisionNotes: cleanNotes }, conn);

      await auditLogRepository.create(
        {
          actorUserId: adminUser.id,
          actorLabel: 'Panitia PPDB',
          actionDescription: `Permintaan revisi berkas untuk ${app.applicant_name} (${app.registration_number}): "${cleanNotes}"`,
          entityType: 'application',
          entityCode: app.registration_number,
          details: { notes: cleanNotes },
        },
        conn
      );

      const messageCode = generateMessageCode();
      const msgContent = `Perhatian: Ada berkas yang perlu diperbaiki pada pendaftaran ${app.registration_number}. Catatan Panitia: "${cleanNotes}". Silakan masuk ke portal untuk unggah ulang.`;

      await whatsappLogRepository.create(
        {
          messageCode,
          applicationId: app.id,
          recipientPhone: app.phone,
          recipientName: app.applicant_name,
          msgType: 'Permintaan Perbaikan Berkas',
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

  async setSelectionResult(regNo, result, adminUser) {
    if (!['accepted', 'rejected'].includes(result)) {
      throw new AppError('Hasil seleksi harus accepted atau rejected.', 400, 'INVALID_RESULT');
    }

    const txResult = await withTransaction(async (conn) => {
      const app = await applicationRepository.findByRegistrationNumber(regNo, conn, { forUpdate: true });
      if (!app) {
        throw new AppError('Pendaftaran tidak ditemukan.', 404, 'APPLICATION_NOT_FOUND');
      }
      if (app.application_status !== 'under_review') {
        throw new AppError('Hasil seleksi hanya dapat ditetapkan setelah berkas berstatus under_review.', 422, 'INVALID_STATUS');
      }

      await applicationRepository.updateStatus(app.id, { status: result }, conn);

      const isAccepted = result === 'accepted';
      await auditLogRepository.create(
        {
          actorUserId: adminUser.id,
          actorLabel: 'Panitia PPDB',
          actionDescription: `Penetapan hasil seleksi: ${app.applicant_name} (${app.registration_number}) ditetapkan ${isAccepted ? 'DITERIMA' : 'TIDAK DITERIMA'}`,
          entityType: 'application',
          entityCode: app.registration_number,
          details: { result },
        },
        conn
      );

      const messageCode = generateMessageCode();
      const msgContent = isAccepted
        ? `Selamat! Calon siswa ${app.applicant_name} (${app.registration_number}) dinyatakan DITERIMA di SMA Muhammadiyah Kota Bogor. Silakan lakukan proses daftar ulang sesuai jadwal.`
        : `Terima kasih telah berpartisipasi dalam seleksi PPDB SMA Muhammadiyah Kota Bogor. Berdasarkan kuota dan hasil seleksi, calon siswa ${app.applicant_name} belum dapat kami terima. Tetap semangat.`;

      await whatsappLogRepository.create(
        {
          messageCode,
          applicationId: app.id,
          recipientPhone: app.phone,
          recipientName: app.applicant_name,
          msgType: 'Pengumuman Hasil Seleksi',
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

    await whatsappService.dispatchQueuedMessage(txResult.waPayload);
    return txResult.mapped;
  },

  async getReportData(type = 'all') {
    const { rows } = await applicationRepository.findAll({ limit: 1000 });
    const mapped = await attachDocumentsToApplications(rows);
    if (type === 'accepted') return mapped.filter((a) => a.status === 'accepted');
    if (type === 'needs_revision') return mapped.filter((a) => a.status === 'needs_revision');
    if (type === 'waiting') return mapped.filter((a) => ['under_review', 'submitted'].includes(a.status));
    return mapped;
  },

  async exportReportCsv(type = 'all') {
    const data = await this.getReportData(type);
    const headers = [
      'Nomor Registrasi',
      'Nama Lengkap',
      'Nomor WhatsApp',
      'Asal Sekolah',
      'Peminatan',
      'NIK',
      'NISN',
      'Nama Orang Tua',
      'Status Pendaftaran',
      'Tanggal Daftar',
    ];

    const lines = [headers.map((h) => sanitizeCsvCell(h)).join(',')];
    for (const a of data) {
      lines.push(
        [
          sanitizeCsvCell(a.id),
          sanitizeCsvCell(a.name),
          sanitizeCsvCell(a.phone),
          sanitizeCsvCell(a.schoolOrigin || '-'),
          sanitizeCsvCell(a.track || 'MIPA'),
          sanitizeCsvCell(a.nik || '-'),
          sanitizeCsvCell(a.nisn || '-'),
          sanitizeCsvCell(a.fatherName || a.motherName || '-'),
          sanitizeCsvCell(a.status),
          sanitizeCsvCell(a.createdAt ? new Date(a.createdAt).toLocaleDateString('id-ID') : '-'),
        ].join(',')
      );
    }

    return `\uFEFF${lines.join('\n')}`;
  },

  async getSettings() {
    const row = await settingsRepository.get();
    return mapSettings(row);
  },

  async updateSettings(payload, adminUser) {
    const current = mapSettings(await settingsRepository.get()) || {};
    const merged = validateSettings(payload, current);
    return withTransaction(async (conn) => {
      const updated = await settingsRepository.update(merged, conn);
      await auditLogRepository.create(
        {
          actorUserId: adminUser.id,
          actorLabel: 'Panitia PPDB',
          actionDescription: `Konfigurasi PPDB diperbarui: Kuota ${updated.quota}, Gelombang: ${updated.wave_name}`,
          entityType: 'settings',
          entityCode: 'ppdb',
        },
        conn
      );
      return mapSettings(updated);
    });
  },

  async getWhatsAppLogs(status = '') {
    const rows = await whatsappLogRepository.findAll({ status });
    return rows.map(mapWhatsAppLog);
  },

  async retryWhatsAppLog(messageCode) {
    const { updated } = await whatsappService.retryMessage(messageCode);
    return mapWhatsAppLog(updated);
  },

  async sendManualWhatsApp({ phone, name = 'Calon Siswa', message }, adminUser) {
    if (!phone || !String(phone).trim() || !message || !String(message).trim()) {
      throw new AppError('Nomor WhatsApp tujuan dan isi pesan wajib diisi.', 400, 'VALIDATION_ERROR');
    }

    const cleanPhone = String(phone).trim();
    const cleanName = String(name || 'Calon Siswa').trim();
    const cleanMsg = String(message).trim();
    const messageCode = generateMessageCode();

    await whatsappLogRepository.create({
      messageCode,
      applicationId: null,
      recipientPhone: cleanPhone,
      recipientName: cleanName,
      msgType: 'Pesan Manual Panitia',
      msgContent: cleanMsg,
      deliveryStatus: 'queued',
    });

    await whatsappService.dispatchQueuedMessage({
      messageCode,
      recipientPhone: cleanPhone,
      msgContent: cleanMsg,
    });

    await auditLogRepository.create({
      actorUserId: adminUser.id,
      actorLabel: 'Panitia PPDB',
      actionDescription: `Mengirim pesan WhatsApp manual (${messageCode}) ke ${cleanPhone}`,
      entityType: 'whatsapp',
      entityCode: messageCode,
    });

    const latest = await whatsappLogRepository.findByCode(messageCode);
    return mapWhatsAppLog(latest);
  },

  async getAuditLogs() {
    const rows = await auditLogRepository.findAll({ limit: 100 });
    return rows.map(mapAuditLog);
  },

  async listAnnouncements() {
    const rows = await announcementRepository.findAll();
    return rows.map(mapAnnouncement);
  },

  async createAnnouncement(payload, adminUser) {
    const clean = validateAnnouncement(payload, { partial: false });
    const created = await announcementRepository.create({ ...clean, createdBy: adminUser.id });
    return mapAnnouncement(created);
  },

  async updateAnnouncement(id, payload) {
    if (!/^\d+$/.test(String(id))) {
      throw new AppError('Pengumuman tidak ditemukan.', 404, 'ANNOUNCEMENT_NOT_FOUND');
    }
    const updated = await announcementRepository.update(id, validateAnnouncement(payload, { partial: true }));
    if (!updated) {
      throw new AppError('Pengumuman tidak ditemukan.', 404, 'ANNOUNCEMENT_NOT_FOUND');
    }
    return mapAnnouncement(updated);
  },

  async deleteAnnouncement(id) {
    const deleted = await announcementRepository.remove(id);
    if (!deleted) {
      throw new AppError('Pengumuman tidak ditemukan.', 404, 'ANNOUNCEMENT_NOT_FOUND');
    }
    return { id: Number(id), deleted: true };
  },
};
