import { env } from '../config/env.js';

function normalizePhoneForFonnte(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export const fonnteClient = {
  async sendMessage({ target, message }) {
    const normalizedTarget = normalizePhoneForFonnte(target);
    if (!normalizedTarget) {
      return {
        ok: false,
        deliveryStatus: 'failed',
        providerMessageId: null,
        errorMessage: 'Nomor tujuan WhatsApp tidak valid.',
      };
    }

    if (!env.FONNTE_TOKEN) {
      return {
        ok: false,
        deliveryStatus: 'failed',
        providerMessageId: null,
        errorMessage: 'FONNTE_TOKEN belum dikonfigurasi di server.',
      };
    }

    try {
      const formBody = new URLSearchParams({
        target: normalizedTarget,
        message: String(message || ''),
        countryCode: '62',
      });

      const response = await fetch(env.FONNTE_API_URL, {
        method: 'POST',
        headers: {
          Authorization: env.FONNTE_TOKEN,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.status) {
        return {
          ok: false,
          deliveryStatus: 'failed',
          providerMessageId: null,
          errorMessage: data?.reason || data?.detail || `Fonnte HTTP ${response.status}`,
        };
      }

      const providerMessageId = Array.isArray(data.id) ? String(data.id[0] || '') : data.id ? String(data.id) : null;
      return {
        ok: true,
        deliveryStatus: 'sent',
        providerMessageId,
        errorMessage: null,
      };
    } catch (err) {
      return {
        ok: false,
        deliveryStatus: 'failed',
        providerMessageId: null,
        errorMessage: err.message || 'Gagal menghubungi API Fonnte.',
      };
    }
  },
};
