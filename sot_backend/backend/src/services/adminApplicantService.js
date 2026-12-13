import { withTransaction } from '../config/database.js';
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as auditLogRepository from '../repositories/auditLogRepository.js';
import * as documentRepository from '../repositories/documentRepository.js';
import * as whatsappLogRepository from '../repositories/whatsappLogRepository.js';
import { AppError } from '../utils/AppError.js';
import { formatMessageCode } from '../utils/regNumber.js';

const VALID_STATUSES = new Set(['draft', 'submitted', 'under_review', 'needs_revision', 'accepted', 'rejected']);
const VALID_TRACKS = new Set(['MIPA', 'IPS']);
const VALID_DOC_TYPES = new Set(['kk', 'akta', 'skl', 'foto']);
const APPROVABLE_STATUSES = new Set(['submitted', 'under_review', 'needs_revision']);
const REVISABLE_STATUSES = new Set(['submitted', 'under_review', 'needs_revision']);

function formatFullApplicant(appRow, docRows) {
  return {
    id: appRow.registration_number,
    registrationNumber: appRow.registration_number,
    name: appRow.applicant_name,
    email: appRow.email,
    phone: appRow.phone,
    gender: appRow.gender,
    pob: appRow.place_of_birth,
    dob: appRow.date_of_birth,
    nik: appRow.nik ?? '',
    nisn: appRow.nisn ?? '',
    address: appRow.home_address,
    fatherName: appRow.father_name,
    fatherJob: appRow.father_job,
    motherName: appRow.mother_name,
    parentPhone: appRow.parent_phone,
    schoolOrigin: appRow.school_origin,
    schoolNpsn: appRow.school_npsn ?? '',
    gradYear: appRow.graduation_year ? String(appRow.graduation_year) : '',
    track: appRow.track,
    avgScore: Number(appRow.average_score || 0),
    status: appRow.application_status,
    revisionNotes: appRow.revision_notes,
    createdAt: appRow.created_at ? new Date(appRow.created_at).toISOString() : null,
    documents: docRows.map((doc) => ({
      id: doc.doc_type,
      name: doc.doc_label,
      required: Boolean(doc.is_required),
      fileName: doc.original_file_name || null,
      status: doc.doc_status,
      uploadedAt: doc.uploaded_at ? new Date(doc.uploaded_at).toISOString() : null,
      revisionNotes: doc.review_notes || '',
    })),
  };
}

export async function listApplicants({ search = '', status = '', track = '', page = 1, limit = 20 }) {
  const cleanSearch = String(search || '').trim();
  const cleanStatus = String(status || '').trim();
  const cleanTrack = String(track || '').trim().toUpperCase();

  if (cleanStatus && !VALID_STATUSES.has(cleanStatus)) {
    throw new AppError('Filter status tidak valid', 400, 'VALIDATION_ERROR');
  }
  if (cleanTrack && !VALID_TRACKS.has(cleanTrack)) {
    throw new AppError('Filter track tidak valid (gunakan MIPA atau IPS)', 400, 'VALIDATION_ERROR');
  }

  const result = await applicationRepository.findPaginatedApplicants({
    search: cleanSearch,
    status: cleanStatus,
    track: cleanTrack,
    page,
    limit,
  });

  const items = result.rows.map((row) => ({
    id: row.registration_number,
    name: row.applicant_name,
    email: row.email,
    phone: row.phone,
    schoolOrigin: row.school_origin,
    track: row.track,
    avgScore: Number(row.average_score || 0),
    status: row.application_status,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  }));

  const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

  return {
    items,
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages,
    },
  };
}

export async function getApplicantDetail(registrationNumber) {
  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftar tidak ditemukan', 404, 'NOT_FOUND');
  }

  const docs = await documentRepository.findByApplicationId(app.id);
  return formatFullApplicant(app, docs);
}

export async function reviewDocument(registrationNumber, docType, adminUser, { status, reviewNotes = '' }) {
  if (!VALID_DOC_TYPES.has(docType)) {
    throw new AppError('Tipe dokumen tidak valid', 400, 'INVALID_DOC_TYPE');
  }

  if (!['valid', 'invalid'].includes(status)) {
    throw new AppError('Status verifikasi dokumen harus "valid" atau "invalid"', 400, 'VALIDATION_ERROR');
  }

  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftar tidak ditemukan', 404, 'NOT_FOUND');
  }

  const existingDoc = await documentRepository.findByApplicationAndDocType(app.id, docType);
  if (!existingDoc) {
    throw new AppError('Dokumen tidak ditemukan', 404, 'NOT_FOUND');
  }

  const cleanNotes = String(reviewNotes || '').trim();

  const updated = await withTransaction(async (conn) => {
    const doc = await documentRepository.reviewSingleDocument(
      app.id,
      docType,
      {
        status,
        reviewNotes: cleanNotes,
        reviewedBy: adminUser.id,
      },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Memverifikasi dokumen ${doc.doc_label} milik ${registrationNumber} menjadi ${status.toUpperCase()}`,
        entityType: 'application',
        entityCode: registrationNumber,
      },
      conn,
    );

    return doc;
  });

  return {
    id: updated.doc_type,
    status: updated.doc_status,
    reviewNotes: updated.review_notes || '',
  };
}

export async function approveAllDocuments(registrationNumber, adminUser) {
  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftar tidak ditemukan', 404, 'NOT_FOUND');
  }

  if (!APPROVABLE_STATUSES.has(app.application_status)) {
    throw new AppError(
      `Tidak dapat menyetujui dokumen untuk status '${app.application_status}'`,
      422,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const docs = await documentRepository.findByApplicationId(app.id);
  const missingDocs = docs.filter((d) => d.doc_status === 'missing' || !d.storage_path);
  if (missingDocs.length > 0) {
    throw new AppError(
      `Seluruh 4 dokumen wajib harus sudah diunggah terlebih dahulu (kurang: ${missingDocs.map((d) => d.doc_label).join(', ')})`,
      422,
      'INCOMPLETE_DOCUMENTS',
    );
  }

  await withTransaction(async (conn) => {
    await documentRepository.approveAllByApplicationId(app.id, adminUser.id, conn);
    await applicationRepository.updateStatusAndRevisionNotes(
      app.id,
      { status: 'under_review', revisionNotes: '' },
      conn,
    );

    const msgSeq = await whatsappLogRepository.getNextMessageSequence(conn);
    await whatsappLogRepository.createLog(
      {
        messageCode: formatMessageCode(msgSeq),
        applicationId: app.id,
        recipientPhone: app.phone,
        recipientName: app.applicant_name,
        msgType: 'Notifikasi Verifikasi Berkas',
        msgContent: `Seluruh berkas pendaftaran ${registrationNumber} telah dinyatakan VALID dan sedang dalam tahap review akhir.`,
        deliveryStatus: 'delivered',
      },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Menyetujui seluruh dokumen ${registrationNumber} dan memindahkan status ke under_review`,
        entityType: 'application',
        entityCode: registrationNumber,
      },
      conn,
    );
  });

  return {
    registrationNumber,
    status: 'under_review',
  };
}

export async function requestRevision(registrationNumber, adminUser, { notes }) {
  const cleanNotes = typeof notes === 'string' ? notes.trim() : '';
  if (cleanNotes.length < 5) {
    throw new AppError('Catatan revisi wajib diisi', 400, 'VALIDATION_ERROR', [
      { field: 'notes', message: 'Catatan revisi minimal 5 karakter' },
    ]);
  }

  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftar tidak ditemukan', 404, 'NOT_FOUND');
  }

  if (!REVISABLE_STATUSES.has(app.application_status)) {
    throw new AppError(
      `Tidak dapat meminta revisi untuk status '${app.application_status}'`,
      422,
      'INVALID_STATUS_TRANSITION',
    );
  }

  await withTransaction(async (conn) => {
    await applicationRepository.updateStatusAndRevisionNotes(
      app.id,
      { status: 'needs_revision', revisionNotes: cleanNotes },
      conn,
    );

    const msgSeq = await whatsappLogRepository.getNextMessageSequence(conn);
    await whatsappLogRepository.createLog(
      {
        messageCode: formatMessageCode(msgSeq),
        applicationId: app.id,
        recipientPhone: app.phone,
        recipientName: app.applicant_name,
        msgType: 'Permintaan Perbaikan Berkas',
        msgContent: `Pemberitahuan revisi berkas (${registrationNumber}): ${cleanNotes}`,
        deliveryStatus: 'delivered',
      },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Mengirim catatan revisi berkas ke ${registrationNumber}`,
        entityType: 'application',
        entityCode: registrationNumber,
      },
      conn,
    );
  });

  return {
    registrationNumber,
    status: 'needs_revision',
    revisionNotes: cleanNotes,
  };
}

export async function setSelectionResult(registrationNumber, adminUser, { result }) {
  if (!['accepted', 'rejected'].includes(result)) {
    throw new AppError('Hasil seleksi harus "accepted" atau "rejected"', 400, 'VALIDATION_ERROR');
  }

  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftar tidak ditemukan', 404, 'NOT_FOUND');
  }

  if (app.application_status !== 'under_review') {
    throw new AppError(
      `Hasil seleksi hanya dapat ditetapkan untuk status 'under_review' (status saat ini: '${app.application_status}')`,
      422,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const statusLabel = result === 'accepted' ? 'DITERIMA' : 'TIDAK DITERIMA';

  await withTransaction(async (conn) => {
    await applicationRepository.updateStatusAndRevisionNotes(
      app.id,
      { status: result, revisionNotes: '' },
      conn,
    );

    const msgSeq = await whatsappLogRepository.getNextMessageSequence(conn);
    await whatsappLogRepository.createLog(
      {
        messageCode: formatMessageCode(msgSeq),
        applicationId: app.id,
        recipientPhone: app.phone,
        recipientName: app.applicant_name,
        msgType: 'Notifikasi Hasil Seleksi',
        msgContent: `Berdasarkan hasil seleksi PPDB SMA Muhammadiyah Kota Bogor (${registrationNumber}), Anda dinyatakan ${statusLabel}.`,
        deliveryStatus: 'delivered',
      },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Menetapkan hasil seleksi ${registrationNumber} menjadi ${statusLabel}`,
        entityType: 'application',
        entityCode: registrationNumber,
      },
      conn,
    );
  });

  return {
    registrationNumber,
    status: result,
    statusLabel,
  };
}
