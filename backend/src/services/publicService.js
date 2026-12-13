import { settingsRepository } from '../repositories/settingsRepository.js';
import { announcementRepository } from '../repositories/announcementRepository.js';

export function mapSettings(row) {
  if (!row) return null;
  return {
    academicYear: row.academic_year,
    waveName: row.wave_name,
    quota: Number(row.quota),
    registrationOpen: Boolean(row.registration_open),
    startDate: row.start_date ? String(row.start_date).slice(0, 10) : null,
    endDate: row.end_date ? String(row.end_date).slice(0, 10) : null,
    schoolName: row.school_name,
    schoolAddress: row.school_address,
    schoolPhone: row.school_phone,
    schoolEmail: row.school_email,
  };
}

export function mapAnnouncement(row) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    isPinned: Boolean(row.is_pinned),
    isPublished: Boolean(row.is_published),
    publishedAt: row.published_at,
    createdAt: row.created_at,
  };
}

export const publicService = {
  async getPublicInfo() {
    const settings = await settingsRepository.get();
    return mapSettings(settings);
  },

  async getPublishedAnnouncements() {
    const rows = await announcementRepository.findPublished();
    return rows.map(mapAnnouncement);
  },
};
