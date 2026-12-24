/**
 * Vercel Serverless Function: /api/whatsapp/send
 * Relays WhatsApp messages to Fonnte API using server-side FONNTE_TOKEN
 * so the token is never exposed to the browser bundle.
 */
function normalizePhoneForFonnte(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  const token = (process.env.FONNTE_TOKEN || '').trim();
  if (!token) {
    return res.status(503).json({
      success: false,
      message: 'FONNTE_TOKEN belum dikonfigurasi di Environment Variables Vercel.',
      data: { status: 'failed', errorMessage: 'FONNTE_TOKEN belum dikonfigurasi di server.' },
    });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const target = normalizePhoneForFonnte(body.phone || body.target);
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!target || target.length < 10 || target.length > 16) {
    return res.status(400).json({
      success: false,
      message: 'Nomor WhatsApp tujuan tidak valid.',
      data: { status: 'failed', errorMessage: 'Nomor WhatsApp tujuan tidak valid.' },
    });
  }

  if (!message || message.length > 2000) {
    return res.status(400).json({
      success: false,
      message: 'Isi pesan wajib diisi (maksimal 2000 karakter).',
      data: { status: 'failed', errorMessage: 'Isi pesan tidak valid.' },
    });
  }

  try {
    const apiUrl = process.env.FONNTE_API_URL || 'https://api.fonnte.com/send';
    const formBody = new URLSearchParams({
      target,
      message,
      countryCode: '62',
    });

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.status) {
      const errorMessage = data?.reason || data?.detail || `Fonnte HTTP ${response.status}`;
      return res.status(200).json({
        success: false,
        message: errorMessage,
        data: { status: 'failed', providerMessageId: null, errorMessage },
      });
    }

    const providerMessageId = Array.isArray(data.id)
      ? String(data.id[0] || '')
      : data.id
        ? String(data.id)
        : null;

    return res.status(200).json({
      success: true,
      message: 'Pesan WhatsApp berhasil dikirim melalui Fonnte.',
      data: { status: 'sent', providerMessageId, errorMessage: null },
    });
  } catch (err) {
    const errorMessage = err?.message || 'Gagal menghubungi API Fonnte.';
    return res.status(502).json({
      success: false,
      message: errorMessage,
      data: { status: 'failed', providerMessageId: null, errorMessage },
    });
  }
}
