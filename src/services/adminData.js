import { env } from '../lib/env';
import { apiFetchBlob, apiRequest } from '../lib/apiClient';
import { mockDb } from '../mocks/mockDb';

export const adminData = {
  async getApplicants() {
    if (env.USE_MOCK) return mockDb.getApplicants();
    const res = await apiRequest('/admin/applicants?limit=500');
    return res.data;
  },

  async getSettings() {
    if (env.USE_MOCK) return mockDb.getSettings();
    const res = await apiRequest('/admin/settings');
    return res.data;
  },

  async updateSettings(settings) {
    if (env.USE_MOCK) return mockDb.updateSettings(settings);
    const res = await apiRequest('/admin/settings', {
      method: 'PUT',
      body: settings,
    });
    return res.data;
  },

  async getAuditLogs() {
    if (env.USE_MOCK) return mockDb.getAuditLogs();
    const res = await apiRequest('/admin/audit-logs');
    return res.data;
  },

  async getWhatsAppLogs() {
    if (env.USE_MOCK) return mockDb.getWhatsAppLogs();
    const res = await apiRequest('/admin/whatsapp-logs');
    return res.data;
  },

  async approveAllDocuments(registrationNumber) {
    if (env.USE_MOCK) return mockDb.approveAllDocuments(registrationNumber);
    const res = await apiRequest(`/admin/applicants/${encodeURIComponent(registrationNumber)}/approve-documents`, {
      method: 'POST',
    });
    return res.data;
  },

  async requestRevision(registrationNumber, notes) {
    if (env.USE_MOCK) return mockDb.requestRevision(registrationNumber, notes);
    const res = await apiRequest(`/admin/applicants/${encodeURIComponent(registrationNumber)}/request-revision`, {
      method: 'POST',
      body: { notes },
    });
    return res.data;
  },

  async setResult(registrationNumber, result) {
    if (env.USE_MOCK) return mockDb.setResult(registrationNumber, result);
    const res = await apiRequest(`/admin/applicants/${encodeURIComponent(registrationNumber)}/result`, {
      method: 'POST',
      body: { result },
    });
    return res.data;
  },

  async retryWhatsAppMessage(messageId) {
    if (env.USE_MOCK) return mockDb.retryWhatsAppMessage(messageId);
    const res = await apiRequest(`/admin/whatsapp-logs/${encodeURIComponent(messageId)}/retry`, {
      method: 'POST',
    });
    return res.data;
  },

  async sendWhatsAppMessage(payload) {
    if (env.USE_MOCK) return payload;
    const res = await apiRequest('/admin/whatsapp-logs/send', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async getDocumentFileBlob(registrationNumber, docType) {
    if (env.USE_MOCK) {
      throw new Error('Preview file hanya tersedia saat terhubung ke server backend.');
    }
    return apiFetchBlob(
      `/admin/applicants/${encodeURIComponent(registrationNumber)}/documents/${encodeURIComponent(docType)}/file`
    );
  },

  async getAnnouncements() {
    if (env.USE_MOCK) return [];
    const res = await apiRequest('/admin/announcements');
    return res.data;
  },

  async createAnnouncement(payload) {
    if (env.USE_MOCK) return payload;
    const res = await apiRequest('/admin/announcements', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateAnnouncement(id, payload) {
    if (env.USE_MOCK) return { id, ...payload };
    const res = await apiRequest(`/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    });
    return res.data;
  },

  async deleteAnnouncement(id) {
    if (env.USE_MOCK) return { id, deleted: true };
    const res = await apiRequest(`/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.data;
  },
};
