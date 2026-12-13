import * as applicationRepository from '../repositories/applicationRepository.js';
import { AppError } from '../utils/AppError.js';
import { buildSanitizedCsv } from '../utils/csvSanitizer.js';

const VALID_REPORT_TYPES = new Set(['all', 'accepted', 'needs_revision', 'waiting']);

function normalizeReportType(type) {
  const cleanType = String(type || 'all').trim();
  if (!VALID_REPORT_TYPES.has(cleanType)) {
    throw new AppError('Tipe laporan tidak valid (gunakan: all, accepted, needs_revision, waiting)', 400, 'VALIDATION_ERROR');
  }
  return cleanType;
}

export async function getReportData(type = 'all') {
  const validType = normalizeReportType(type);
  const rows = await applicationRepository.findForReport(validType);

  const items = rows.map((row) => ({
    registrationNumber: row.registration_number,
    name: row.applicant_name,
    email: row.email,
    phone: row.phone,
    nik: row.nik || '',
    nisn: row.nisn || '',
    gender: row.gender || '',
    schoolOrigin: row.school_origin,
    track: row.track,
    avgScore: Number(row.average_score || 0),
    status: row.application_status,
    revisionNotes: row.revision_notes || '',
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  }));

  return {
    type: validType,
    items,
  };
}

export async function exportReportCsv(type = 'all') {
  const { type: validType, items } = await getReportData(type);

  const headers = [
    'No. Registrasi',
    'Nama Lengkap',
    'Email',
    'No. HP',
    'NIK',
    'NISN',
    'L/P',
    'Asal Sekolah',
    'Peminatan',
    'Nilai Rata-Rata',
    'Status',
    'Catatan Revisi',
    'Tanggal Daftar',
  ];

  const matrix = items.map((item) => [
    item.registrationNumber,
    item.name,
    item.email,
    item.phone,
    item.nik,
    item.nisn,
    item.gender,
    item.schoolOrigin,
    item.track,
    item.avgScore,
    item.status,
    item.revisionNotes,
    item.createdAt || '',
  ]);

  const csvContent = buildSanitizedCsv(headers, matrix);
  return {
    filename: `laporan-ppdb-${validType}.csv`,
    csvContent,
  };
}
