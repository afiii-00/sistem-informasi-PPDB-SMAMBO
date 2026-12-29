import { env } from '../lib/env';
import { apiRequest } from '../lib/apiClient';
import { mockDb } from '../mocks/mockDb';
import { dispatchLatestMockWhatsApp } from '../lib/whatsappRelay';

export const applicantData = {
  async getApplicantById(registrationNumber) {
    if (env.USE_MOCK) return mockDb.getApplicantById(registrationNumber);
    const res = await apiRequest(`/applications/${encodeURIComponent(registrationNumber)}`);
    return res.data;
  },

  async updateApplicant(registrationNumber, updates) {
    if (env.USE_MOCK) return mockDb.updateApplicant(registrationNumber, updates);
    const res = await apiRequest(`/applications/${encodeURIComponent(registrationNumber)}`, {
      method: 'PATCH',
      body: updates,
    });
    return res.data;
  },

  async submitRegistration(registrationNumber) {
    if (env.USE_MOCK) {
      const app = mockDb.submitRegistration(registrationNumber);
      if (app) await dispatchLatestMockWhatsApp(mockDb);
      return app;
    }
    const res = await apiRequest(`/applications/${encodeURIComponent(registrationNumber)}/submit`, {
      method: 'POST',
    });
    return res.data;
  },

  async uploadDocument(registrationNumber, documentType, file) {
    if (env.USE_MOCK) {
      mockDb.uploadDocument(registrationNumber, documentType, typeof file === 'string' ? file : file.name);
      return mockDb.getApplicantById(registrationNumber);
    }
    if (!(file instanceof File)) throw new Error('Pilih file yang akan diunggah.');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      throw new Error('File harus berformat PDF, JPG, atau PNG.');
    }
    if (file.size > 2 * 1024 * 1024) throw new Error('Ukuran file maksimal 2 MB.');

    const formData = new FormData();
    formData.append('file', file);

    const res = await apiRequest(
      `/applications/${encodeURIComponent(registrationNumber)}/documents/${encodeURIComponent(documentType)}`,
      {
        method: 'POST',
        body: formData,
        isFormData: true,
      }
    );
    return res.data;
  },
};
