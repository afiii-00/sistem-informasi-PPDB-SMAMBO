import { env } from '../lib/env';
import { apiRequest } from '../lib/apiClient';
import { mockDb } from '../mocks/mockDb';

export const publicData = {
  async getInfo() {
    if (env.USE_MOCK) return mockDb.getSettings();
    const res = await apiRequest('/public/info');
    return res.data;
  },

  async getAnnouncements() {
    if (env.USE_MOCK) {
      return [
        {
          id: 1,
          title: 'Pembukaan Pendaftaran PPDB Gelombang 1 TP. 2026/2027',
          body: 'Pendaftaran gelombang 1 dibuka secara online untuk seluruh calon peserta didik baru. Dapatkan keringanan biaya pendaftaran bagi 50 pendaftar pertama.',
          isPinned: true,
          publishedAt: '2026-01-15T08:00:00.000Z',
        },
        {
          id: 2,
          title: 'Ketentuan dan Panduan Scan Berkas Dokumen',
          body: 'Pastikan dokumen yang diunggah terbaca dengan jelas dan tidak buram untuk mempercepat proses verifikasi oleh tim panitia.',
          isPinned: false,
          publishedAt: '2026-01-20T09:00:00.000Z',
        },
        {
          id: 3,
          title: 'Layanan Bantuan dan Helpdesk WhatsApp PPDB',
          body: 'Jika mengalami kendala pengisian formulir, silakan hubungi tim helpdesk panitia melalui nomor WhatsApp resmi pada hari kerja pukul 08:00 - 15:00 WIB.',
          isPinned: false,
          publishedAt: '2026-01-25T10:00:00.000Z',
        },
      ];
    }
    const res = await apiRequest('/public/announcements');
    return res.data;
  },
};
