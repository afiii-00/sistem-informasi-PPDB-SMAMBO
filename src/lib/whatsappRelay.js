/**
 * Client-side helper to relay WhatsApp messages through Vercel Serverless Function
 * (/api/whatsapp/send) when running in mock/demo mode on Vercel.
 */
export async function sendViaServerlessFonnte({ phone, message }) {
  try {
    const response = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, message }),
    });
    const payload = await response.json().catch(() => null);
    if (!payload) {
      return {
        status: 'failed',
        errorMessage: `HTTP ${response.status}: Endpoint /api/whatsapp/send tidak merespons JSON.`,
      };
    }
    return {
      status: payload.data?.status || (payload.success ? 'sent' : 'failed'),
      errorMessage: payload.data?.errorMessage || (payload.success ? null : payload.message || 'Gagal mengirim via Fonnte.'),
    };
  } catch (err) {
    return { status: 'failed', errorMessage: err?.message || 'Gagal menghubungi endpoint WhatsApp.' };
  }
}

/**
 * Dispatches the latest queued/created mockDb WhatsApp log via /api/whatsapp/send
 * and persists the real Fonnte delivery status back to mockDb.
 */
export async function dispatchLatestMockWhatsApp(mockDb) {
  const latest = mockDb.getWhatsAppLogs()?.[0];
  if (!latest || !latest.recipient || !latest.content) return null;
  const relay = await sendViaServerlessFonnte({
    phone: latest.recipient,
    message: latest.content,
  });
  return mockDb.updateWhatsAppLogStatus(latest.id, relay);
}
