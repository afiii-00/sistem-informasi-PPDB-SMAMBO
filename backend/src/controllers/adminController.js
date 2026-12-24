import { adminService } from '../services/adminService.js';
import { sendSuccess } from '../utils/response.js';

export const adminController = {
  async getDashboard(_req, res, next) {
    try {
      const data = await adminService.getDashboard();
      return sendSuccess(res, { message: 'Ringkasan dashboard berhasil diambil', data });
    } catch (err) {
      return next(err);
    }
  },

  async listApplicants(req, res, next) {
    try {
      const { items, meta } = await adminService.listApplicants(req.query);
      return sendSuccess(res, { message: 'Daftar pendaftar berhasil diambil', data: items, meta });
    } catch (err) {
      return next(err);
    }
  },

  async getApplicantDetail(req, res, next) {
    try {
      const data = await adminService.getApplicantDetail(req.params.registrationNumber);
      return sendSuccess(res, { message: 'Detail pendaftar berhasil diambil', data });
    } catch (err) {
      return next(err);
    }
  },

  async downloadDocumentFile(req, res, next) {
    try {
      const { fullPath, fileName, mimeType } = await adminService.getDocumentFile(
        req.params.registrationNumber,
        req.params.docType
      );
      const safeName = String(fileName || 'berkas').replace(/[^\w.\- ()]/g, '_');
      const disposition = mimeType === 'application/octet-stream' ? 'attachment' : 'inline';
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(fileName || 'berkas')}`);
      res.setHeader('Cache-Control', 'private, no-store');
      return res.sendFile(fullPath);
    } catch (err) {
      return next(err);
    }
  },

  async verifyDocument(req, res, next) {
    try {
      const data = await adminService.verifySingleDocument(
        req.params.registrationNumber,
        req.params.docType,
        req.body,
        req.user
      );
      return sendSuccess(res, { message: 'Status dokumen berhasil diperbarui', data });
    } catch (err) {
      return next(err);
    }
  },

  async approveAllDocuments(req, res, next) {
    try {
      const data = await adminService.approveAllDocuments(req.params.registrationNumber, req.user);
      return sendSuccess(res, { message: 'Seluruh dokumen ditandai valid dan masuk tahap review akhir', data });
    } catch (err) {
      return next(err);
    }
  },

  async requestRevision(req, res, next) {
    try {
      const data = await adminService.requestRevision(req.params.registrationNumber, req.body.notes, req.user);
      return sendSuccess(res, { message: 'Permintaan revisi berkas berhasil dikirim', data });
    } catch (err) {
      return next(err);
    }
  },

  async setResult(req, res, next) {
    try {
      const data = await adminService.setSelectionResult(req.params.registrationNumber, req.body.result, req.user);
      const label = req.body.result === 'accepted' ? 'DITERIMA' : 'TIDAK DITERIMA';
      return sendSuccess(res, { message: `Hasil seleksi berhasil ditetapkan: ${label}`, data });
    } catch (err) {
      return next(err);
    }
  },

  async getReports(req, res, next) {
    try {
      const data = await adminService.getReportData(req.query.type);
      return sendSuccess(res, { message: 'Data laporan berhasil diambil', data, meta: { total: data.length } });
    } catch (err) {
      return next(err);
    }
  },

  async exportReports(req, res, next) {
    try {
      const type = req.query.type || 'all';
      const csv = await adminService.exportReportCsv(type);
      const fileName = `laporan_spmb_smambo_${type}_${new Date().toISOString().slice(0, 10)}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },

  async getSettings(_req, res, next) {
    try {
      const data = await adminService.getSettings();
      return sendSuccess(res, { message: 'Pengaturan SPMB berhasil diambil', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const data = await adminService.updateSettings(req.body, req.user);
      return sendSuccess(res, { message: 'Pengaturan SPMB berhasil diperbarui', data });
    } catch (err) {
      return next(err);
    }
  },

  async getWhatsAppLogs(req, res, next) {
    try {
      const data = await adminService.getWhatsAppLogs(req.query.status);
      return sendSuccess(res, { message: 'Log WhatsApp berhasil diambil', data, meta: { total: data.length } });
    } catch (err) {
      return next(err);
    }
  },

  async retryWhatsAppLog(req, res, next) {
    try {
      const data = await adminService.retryWhatsAppLog(req.params.messageCode);
      return sendSuccess(res, { message: 'Pesan WhatsApp berhasil dikirim ulang', data });
    } catch (err) {
      return next(err);
    }
  },

  async sendWhatsAppMessage(req, res, next) {
    try {
      const data = await adminService.sendManualWhatsApp(req.body, req.user);
      return sendSuccess(res, { statusCode: 201, message: 'Pesan WhatsApp diproses melalui Fonnte', data });
    } catch (err) {
      return next(err);
    }
  },

  async getAuditLogs(_req, res, next) {
    try {
      const data = await adminService.getAuditLogs();
      return sendSuccess(res, { message: 'Audit log berhasil diambil', data, meta: { total: data.length } });
    } catch (err) {
      return next(err);
    }
  },

  async listAnnouncements(_req, res, next) {
    try {
      const data = await adminService.listAnnouncements();
      return sendSuccess(res, { message: 'Daftar pengumuman berhasil diambil', data });
    } catch (err) {
      return next(err);
    }
  },

  async createAnnouncement(req, res, next) {
    try {
      const data = await adminService.createAnnouncement(req.body, req.user);
      return sendSuccess(res, { statusCode: 201, message: 'Pengumuman berhasil dibuat', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateAnnouncement(req, res, next) {
    try {
      const data = await adminService.updateAnnouncement(req.params.id, req.body);
      return sendSuccess(res, { message: 'Pengumuman berhasil diperbarui', data });
    } catch (err) {
      return next(err);
    }
  },

  async deleteAnnouncement(req, res, next) {
    try {
      const data = await adminService.deleteAnnouncement(req.params.id);
      return sendSuccess(res, { message: 'Pengumuman berhasil dihapus', data });
    } catch (err) {
      return next(err);
    }
  },
};
