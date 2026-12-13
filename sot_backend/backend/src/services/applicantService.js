import fs from 'node:fs';
import { withTransaction } from '../config/database.js';
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as auditLogRepository from '../repositories/auditLogRepository.js';
import * as documentRepository from '../repositories/documentRepository.js';
import * as whatsappLogRepository from '../repositories/whatsappLogRepository.js';
import { AppError } from '../utils/AppError.js';
import { formatMessageCode } from '../utils/regNumber.js';

const EDITABLE_STATUSES = new Set(['draft', 'needs_revision']);

function formatApplicationResponse(appRow, docRows) {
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

async function ensureOwnedEditableApplication(registrationNumber, userId) {
  const app = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  if (!app) {
    throw new AppError('Data pendaftaran tidak ditemukan', 404, 'NOT_FOUND');
  }

  if (Number(app.user_id) !== Number(userId)) {
    throw new AppError('Anda tidak memiliki izin untuk mengakses pendaftaran ini', 403, 'FORBIDDEN');
  }

  if (!EDITABLE_STATUSES.has(app.application_status)) {
    throw new AppError(
      `Pendaftaran dengan status '${app.application_status}' tidak dapat diubah`,
      422,
      'INVALID_STATUS_TRANSITION',
    );
  }

  return app;
}

export async function getMyApplication(userId) {
  const app = await applicationRepository.findFullByUserId(userId);
  if (!app) {
    throw new AppError('Data pendaftaran tidak ditemukan', 404, 'NOT_FOUND');
  }

  const docs = await documentRepository.findByApplicationId(app.id);
  return formatApplicationResponse(app, docs);
}

export async function updateDraft(registrationNumber, userId, payload = {}) {
  const app = await ensureOwnedEditableApplication(registrationNumber, userId);

  const errors = [];
  const columnValues = {};

  if (payload.name !== undefined) {
    columnValues.applicant_name = String(payload.name || '').trim();
  }
  if (payload.phone !== undefined) {
    columnValues.phone = String(payload.phone || '').trim();
  }
  if (payload.nik !== undefined) {
    const cleanNik = String(payload.nik || '').trim();
    if (cleanNik && !/^\d{16}$/.test(cleanNik)) {
      errors.push({ field: 'nik', message: 'NIK harus terdiri dari 16 digit angka' });
    } else {
      columnValues.nik = cleanNik || null;
    }
  }
  if (payload.nisn !== undefined) {
    const cleanNisn = String(payload.nisn || '').trim();
    if (cleanNisn && !/^\d{10}$/.test(cleanNisn)) {
      errors.push({ field: 'nisn', message: 'NISN harus terdiri dari 10 digit angka' });
    } else {
      columnValues.nisn = cleanNisn || null;
    }
  }
  if (payload.gender !== undefined) {
    const cleanGender = String(payload.gender || '').trim().toUpperCase();
    if (cleanGender && !['L', 'P'].includes(cleanGender)) {
      errors.push({ field: 'gender', message: 'Jenis kelamin harus L atau P' });
    } else {
      columnValues.gender = cleanGender || null;
    }
  }
  if (payload.pob !== undefined) {
    columnValues.place_of_birth = String(payload.pob || '').trim();
  }
  if (payload.dob !== undefined) {
    const cleanDob = String(payload.dob || '').trim();
    if (cleanDob && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDob)) {
      errors.push({ field: 'dob', message: 'Format tanggal lahir harus YYYY-MM-DD' });
    } else {
      columnValues.date_of_birth = cleanDob || null;
    }
  }
  if (payload.address !== undefined) {
    columnValues.home_address = String(payload.address || '').trim();
  }
  if (payload.fatherName !== undefined) {
    columnValues.father_name = String(payload.fatherName || '').trim();
  }
  if (payload.fatherJob !== undefined) {
    columnValues.father_job = String(payload.fatherJob || '').trim();
  }
  if (payload.motherName !== undefined) {
    columnValues.mother_name = String(payload.motherName || '').trim();
  }
  if (payload.parentPhone !== undefined) {
    columnValues.parent_phone = String(payload.parentPhone || '').trim();
  }
  if (payload.schoolOrigin !== undefined) {
    columnValues.school_origin = String(payload.schoolOrigin || '').trim();
  }
  if (payload.schoolNpsn !== undefined) {
    const cleanNpsn = String(payload.schoolNpsn || '').trim();
    if (cleanNpsn && !/^\d{8}$/.test(cleanNpsn)) {
      errors.push({ field: 'schoolNpsn', message: 'NPSN sekolah harus 8 digit angka' });
    } else {
      columnValues.school_npsn = cleanNpsn || null;
    }
  }
  if (payload.gradYear !== undefined) {
    const cleanGradYear = String(payload.gradYear || '').trim();
    if (cleanGradYear) {
      const parsedYear = Number.parseInt(cleanGradYear, 10);
      if (Number.isNaN(parsedYear) || parsedYear < 2000 || parsedYear > 2099) {
        errors.push({ field: 'gradYear', message: 'Tahun lulus tidak valid' });
      } else {
        columnValues.graduation_year = parsedYear;
      }
    } else {
      columnValues.graduation_year = null;
    }
  }
  if (payload.track !== undefined) {
    const cleanTrack = String(payload.track || '').trim().toUpperCase();
    if (!['MIPA', 'IPS'].includes(cleanTrack)) {
      errors.push({ field: 'track', message: 'Peminatan harus MIPA atau IPS' });
    } else {
      columnValues.track = cleanTrack;
    }
  }
  if (payload.avgScore !== undefined) {
    const parsedScore = Number(payload.avgScore);
    if (Number.isNaN(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      errors.push({ field: 'avgScore', message: 'Nilai rata-rata harus antara 0 dan 100' });
    } else {
      columnValues.average_score = parsedScore;
    }
  }

  if (errors.length > 0) {
    throw new AppError('Data formulir tidak valid', 400, 'VALIDATION_ERROR', errors);
  }

  await applicationRepository.updateDraftById(app.id, columnValues);

  const updatedApp = await applicationRepository.findFullByRegistrationNumber(registrationNumber);
  const docs = await documentRepository.findByApplicationId(updatedApp.id);
  return formatApplicationResponse(updatedApp, docs);
}

export async function uploadDocument(registrationNumber, docType, userId, file) {
  if (!file) {
    throw new AppError('File berkas wajib diunggah pada field "file"', 400, 'VALIDATION_ERROR');
  }

  try {
    const app = await ensureOwnedEditableApplication(registrationNumber, userId);

    const existingDoc = await documentRepository.findByApplicationAndDocType(app.id, docType);
    if (!existingDoc) {
      throw new AppError('Slot dokumen tidak ditemukan', 404, 'NOT_FOUND');
    }

    const storagePath = `uploads/${registrationNumber}/${docType}/${file.filename}`;

    const updatedDoc = await withTransaction(async (conn) => {
      const doc = await documentRepository.updateUploadedDocument(
        app.id,
        docType,
        {
          originalFileName: file.originalname,
          storagePath,
        },
        conn,
      );

      await auditLogRepository.createAuditLog(
        {
          actorUserId: userId,
          actorLabel: app.applicant_name || 'Calon Siswa',
          actionDescription: `Mengunggah berkas ${doc.doc_label} (${file.originalname}) untuk ${registrationNumber}`,
          entityType: 'application',
          entityCode: registrationNumber,
        },
        conn,
      );

      return doc;
    });

    return {
      docLabel: updatedDoc.doc_label,
      document: {
        id: updatedDoc.doc_type,
        name: updatedDoc.doc_label,
        fileName: updatedDoc.original_file_name,
        status: updatedDoc.doc_status,
        uploadedAt: updatedDoc.uploaded_at ? new Date(updatedDoc.uploaded_at).toISOString() : null,
      },
    };
  } catch (err) {
    if (file?.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    throw err;
  }
}

export async function submitApplication(registrationNumber, userId) {
  const app = await ensureOwnedEditableApplication(registrationNumber, userId);

  const errors = [];
  if (!app.applicant_name || !app.applicant_name.trim()) {
    errors.push({ field: 'name', message: 'Nama lengkap wajib diisi sebelum mengajukan pendaftaran' });
  }
  if (!app.nik || !/^\d{16}$/.test(app.nik)) {
    errors.push({ field: 'nik', message: 'NIK wajib diisi dengan 16 digit angka' });
  }
  if (!app.nisn || !/^\d{10}$/.test(app.nisn)) {
    errors.push({ field: 'nisn', message: 'NISN wajib diisi dengan 10 digit angka' });
  }
  if (!app.school_origin || !app.school_origin.trim()) {
    errors.push({ field: 'schoolOrigin', message: 'Asal sekolah wajib diisi sebelum mengajukan pendaftaran' });
  }

  if (errors.length > 0) {
    throw new AppError('Data wajib pendaftaran belum lengkap', 422, 'VALIDATION_ERROR', errors);
  }

  await withTransaction(async (conn) => {
    await applicationRepository.updateStatusToSubmitted(app.id, conn);

    const msgSeq = await whatsappLogRepository.getNextMessageSequence(conn);
    const messageCode = formatMessageCode(msgSeq);
    await whatsappLogRepository.createLog(
      {
        messageCode,
        applicationId: app.id,
        recipientPhone: app.phone,
        recipientName: app.applicant_name,
        msgType: 'Konfirmasi Pengajuan Berkas',
        msgContent: 'Berkas pendaftaran Anda telah berhasil diserahkan ke panitia untuk tahap verifikasi dokumen.',
        deliveryStatus: 'delivered',
      },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: userId,
        actorLabel: app.applicant_name,
        actionDescription: `Mengajukan pendaftaran final ${registrationNumber}`,
        entityType: 'application',
        entityCode: registrationNumber,
      },
      conn,
    );
  });

  return {
    registrationNumber,
    status: 'submitted',
  };
}
