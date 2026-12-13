import { withTransaction } from '../config/database.js';
import * as auditLogRepository from '../repositories/auditLogRepository.js';
import * as settingsRepository from '../repositories/settingsRepository.js';
import { AppError } from '../utils/AppError.js';

function formatSettings(row) {
  return {
    academicYear: row.academic_year,
    waveName: row.wave_name,
    quota: Number(row.quota),
    registrationOpen: Boolean(row.registration_open),
    startDate: row.start_date,
    endDate: row.end_date,
    schoolName: row.school_name,
    schoolAddress: row.school_address,
    schoolPhone: row.school_phone,
    schoolEmail: row.school_email,
  };
}

export async function getSettings() {
  const settings = await settingsRepository.getSettings();
  if (!settings) {
    throw new AppError('Konfigurasi PPDB belum tersedia', 404, 'NOT_FOUND');
  }
  return formatSettings(settings);
}

export async function updateSettings(adminUser, payload = {}) {
  const current = await settingsRepository.getSettings();
  if (!current) {
    throw new AppError('Konfigurasi PPDB belum tersedia', 404, 'NOT_FOUND');
  }

  const academicYear =
    payload.academicYear !== undefined ? String(payload.academicYear).trim() : current.academic_year;
  const waveName = payload.waveName !== undefined ? String(payload.waveName).trim() : current.wave_name;
  const quota = payload.quota !== undefined ? Number.parseInt(payload.quota, 10) : Number(current.quota);
  const registrationOpen =
    payload.registrationOpen !== undefined ? Boolean(payload.registrationOpen) : Boolean(current.registration_open);
  const startDate = payload.startDate !== undefined ? payload.startDate : current.start_date;
  const endDate = payload.endDate !== undefined ? payload.endDate : current.end_date;
  const schoolName = payload.schoolName !== undefined ? String(payload.schoolName).trim() : current.school_name;
  const schoolAddress =
    payload.schoolAddress !== undefined ? String(payload.schoolAddress).trim() : current.school_address;
  const schoolPhone = payload.schoolPhone !== undefined ? String(payload.schoolPhone).trim() : current.school_phone;
  const schoolEmail = payload.schoolEmail !== undefined ? String(payload.schoolEmail).trim() : current.school_email;

  const errors = [];
  if (!academicYear) errors.push({ field: 'academicYear', message: 'Tahun ajaran wajib diisi' });
  if (!waveName) errors.push({ field: 'waveName', message: 'Nama gelombang wajib diisi' });
  if (Number.isNaN(quota) || quota < 1) errors.push({ field: 'quota', message: 'Kuota minimal 1' });
  if (!schoolName) errors.push({ field: 'schoolName', message: 'Nama sekolah wajib diisi' });
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(String(startDate))) {
    errors.push({ field: 'startDate', message: 'Format startDate harus YYYY-MM-DD' });
  }
  if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(String(endDate))) {
    errors.push({ field: 'endDate', message: 'Format endDate harus YYYY-MM-DD' });
  }

  if (errors.length > 0) {
    throw new AppError('Data pengaturan PPDB tidak valid', 400, 'VALIDATION_ERROR', errors);
  }

  const updated = await withTransaction(async (conn) => {
    const row = await settingsRepository.updateSettings(
      {
        academicYear,
        waveName,
        quota,
        registrationOpen,
        startDate,
        endDate,
        schoolName,
        schoolAddress,
        schoolPhone,
        schoolEmail,
      },
      conn,
    );

    await auditLogRepository.createAuditLog(
      {
        actorUserId: adminUser.id,
        actorLabel: `${adminUser.name} (adm_${String(adminUser.id).padStart(2, '0')})`,
        actionDescription: `Memperbarui pengaturan PPDB (${waveName}, Kuota: ${quota}, Buka: ${registrationOpen ? 'Ya' : 'Tidak'})`,
        entityType: 'settings',
        entityCode: 'ppdb_settings',
      },
      conn,
    );

    return row;
  });

  return formatSettings(updated);
}
