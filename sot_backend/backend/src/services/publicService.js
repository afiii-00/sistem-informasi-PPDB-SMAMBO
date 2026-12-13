import * as announcementRepository from '../repositories/announcementRepository.js';
import * as settingsRepository from '../repositories/settingsRepository.js';
import { AppError } from '../utils/AppError.js';

export async function getPublicInfo() {
  const settings = await settingsRepository.getSettings();
  if (!settings) {
    throw new AppError('Konfigurasi PPDB belum tersedia', 404, 'NOT_FOUND');
  }

  return {
    academicYear: settings.academic_year,
    waveName: settings.wave_name,
    quota: Number(settings.quota),
    registrationOpen: Boolean(settings.registration_open),
    startDate: settings.start_date,
    endDate: settings.end_date,
    schoolName: settings.school_name,
    schoolAddress: settings.school_address,
    schoolPhone: settings.school_phone,
    schoolEmail: settings.school_email,
  };
}

export async function getPublicAnnouncements() {
  const rows = await announcementRepository.findPublishedAnnouncements();
  return rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    body: row.body,
    isPinned: Boolean(row.is_pinned),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  }));
}
