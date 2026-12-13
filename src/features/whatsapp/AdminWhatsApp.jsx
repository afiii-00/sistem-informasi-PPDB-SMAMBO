import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { FormField, Input, Textarea } from '../../components/ui/FormField';
import { MessageSquare, RefreshCw, CheckCircle2, AlertCircle, Clock3, Send } from 'lucide-react';
import { maskPhoneNumber } from '../../lib/formatters';
import { adminData } from '../../services/adminData';

export function AdminWhatsApp() {
  const [messages, setMessages] = useState([]);
  const [dataError, setDataError] = useState('');
  const [notice, setNotice] = useState('');
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendForm, setSendForm] = useState({
    phone: '',
    name: '',
    message: 'Halo! Ini adalah pesan resmi dari Panitia PPDB SMA Muhammadiyah Kota Bogor.',
  });

  const loadData = async () => {
    const data = await adminData.getWhatsAppLogs();
    setMessages(data);
  };

  useEffect(() => {
    let active = true;
    loadData().catch((error) => { if (active) setDataError(error.message || 'Log WhatsApp gagal dimuat.'); });
    return () => { active = false; };
  }, []);

  const handleRetry = async (msgId) => {
    try {
      setDataError('');
      setNotice('');
      const updated = await adminData.retryWhatsAppMessage(msgId);
      await loadData();
      if (updated?.status === 'failed') {
        setDataError(`Pengiriman ulang ${msgId} gagal: ${updated.errorMessage || 'Periksa nomor tujuan / device Fonnte.'}`);
      } else {
        setNotice(`Pesan ${msgId} berhasil dikirim ulang melalui Fonnte.`);
      }
    } catch (error) {
      setDataError(error.message || 'Pengiriman ulang gagal.');
    }
  };

  const handleSendManual = async (e) => {
    e.preventDefault();
    setDataError('');
    setNotice('');
    if (!sendForm.phone.trim() || !sendForm.message.trim()) {
      setDataError('Nomor WhatsApp tujuan dan isi pesan wajib diisi.');
      return;
    }

    try {
      setSending(true);
      const sent = await adminData.sendWhatsAppMessage(sendForm);
      await loadData();
      setSendModalOpen(false);
      setSendForm((prev) => ({ ...prev, phone: '', name: '' }));
      if (sent?.status === 'failed') {
        setDataError(`Pesan ${sent.id} tercatat gagal: ${sent.errorMessage || 'Periksa koneksi device Fonnte.'}`);
      } else {
        setNotice(`Pesan ${sent.id} berhasil dikirim ke ${sent.recipient} melalui Fonnte.`);
      }
    } catch (error) {
      setDataError(error.message || 'Gagal mengirim pesan WhatsApp.');
    } finally {
      setSending(false);
    }
  };

  const deliveredCount = messages.filter((m) => ['delivered', 'sent'].includes(m.status)).length;
  const failedCount = messages.filter((m) => m.status === 'failed').length;
  const rate = messages.length > 0 ? Math.round((deliveredCount / messages.length) * 100) : 100;

  return (
    <div>
      <div
        style={{
          marginBottom: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--color-brand-950)', margin: 0 }}>
            WhatsApp Gateway & Riwayat Notifikasi
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
            Monitoring pengiriman notifikasi otomatis PPDB ke nomor WhatsApp calon siswa dan orang tua.
          </p>
        </div>
        <Button variant="primary" icon={Send} onClick={() => setSendModalOpen(true)}>
          Kirim Pesan WhatsApp
        </Button>
      </div>

      {dataError && <Alert variant="danger" style={{ marginBottom: '20px' }}>{dataError}</Alert>}
      {notice && <Alert variant="success" style={{ marginBottom: '20px' }}>{notice}</Alert>}

      <Alert variant="info" style={{ marginBottom: '24px' }}>
        <strong>Fonnte WhatsApp Gateway Aktif:</strong> Seluruh pesan pendaftaran, verifikasi berkas, permintaan revisi, dan pengumuman hasil seleksi dikirim langsung melalui Fonnte API dari sisi backend.
      </Alert>

      {/* Gateway Status Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <Card>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Status Server Provider</div>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--color-success)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: 'var(--color-success)' }} />
            Terhubung (Fonnte API)
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>Latency Rata-rata: 110ms</div>
        </Card>

        <Card>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Pesan Terkirim Sukses</div>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--color-brand-950)', marginTop: '4px' }}>{deliveredCount} Pesan</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-success)', marginTop: '4px' }}>Tingkat Pengiriman: {rate}%</div>
        </Card>

        <Card>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>Gagal / Perlu Retry</div>
          <div style={{ fontSize: '1.4rem', fontWeight: '800', color: failedCount > 0 ? 'var(--color-danger)' : 'var(--color-text-muted)', marginTop: '4px' }}>
            {failedCount} Pesan
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
            {failedCount > 0 ? 'Nomor tidak valid / tidak terdaftar' : 'Semua pesan terkirim'}
          </div>
        </Card>
      </div>

      {/* Message History Table */}
      <Card title="Riwayat Notifikasi WhatsApp" subtitle="Daftar pesan terpicu dari peristiwa pendaftaran, verifikasi, dan kelulusan">
        <div style={{ overflowX: 'auto', marginTop: '12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}>
                <th style={{ padding: '10px 8px', fontWeight: '600' }}>ID Pesan</th>
                <th style={{ padding: '10px 8px', fontWeight: '600' }}>Penerima (Masked)</th>
                <th style={{ padding: '10px 8px', fontWeight: '600' }}>Jenis Notifikasi</th>
                <th style={{ padding: '10px 8px', fontWeight: '600' }}>Isi Pesan</th>
                <th style={{ padding: '10px 8px', fontWeight: '600' }}>Status</th>
                <th style={{ padding: '10px 8px', fontWeight: '600' }}>Waktu</th>
                <th style={{ padding: '10px 8px', fontWeight: '600', textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((msg) => (
                <tr key={msg.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                  <td style={{ padding: '12px 8px', fontWeight: '700', color: 'var(--color-brand-700)' }}>
                    {msg.id}
                  </td>
                  <td style={{ padding: '12px 8px' }}>
                    <div style={{ fontWeight: '600', color: 'var(--color-text)' }}>{msg.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {maskPhoneNumber(msg.recipient)}
                    </div>
                  </td>
                  <td style={{ padding: '12px 8px', fontWeight: '600', color: 'var(--color-brand-800)' }}>
                    {msg.type}
                  </td>
                  <td style={{ padding: '12px 8px', color: 'var(--color-text-secondary)', maxWidth: '320px', lineHeight: 1.4 }}>
                    {msg.content}
                  </td>
                  <td style={{ padding: '12px 8px' }}>
                    {msg.status === 'delivered' || msg.status === 'sent' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--color-success)', fontSize: '0.8rem', fontWeight: '600' }}>
                        <CheckCircle2 size={14} /> Terkirim
                      </span>
                    ) : msg.status === 'failed' ? (
                      <div>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--color-danger)', fontSize: '0.8rem', fontWeight: '600' }}>
                          <AlertCircle size={14} /> Gagal
                        </span>
                        {msg.errorMessage && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--color-danger)', marginTop: '2px', maxWidth: '180px' }}>
                            {msg.errorMessage}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--color-warning)', fontSize: '0.8rem', fontWeight: '600' }}>
                        <Clock3 size={14} /> Dalam antrean
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '12px 8px', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    {msg.time}
                  </td>
                  <td style={{ padding: '12px 8px', textAlign: 'center' }}>
                    {msg.status === 'failed' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={RefreshCw}
                        onClick={() => handleRetry(msg.id)}
                      >
                        Kirim Ulang
                      </Button>
                    ) : (
                      <span style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        isOpen={sendModalOpen}
        onClose={() => !sending && setSendModalOpen(false)}
        title="Kirim Pesan WhatsApp (Fonnte)"
      >
        <form onSubmit={handleSendManual} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <FormField label="Nomor WhatsApp Tujuan" id="wa-phone" required>
            <Input
              id="wa-phone"
              type="text"
              placeholder="Contoh: 081234567890"
              value={sendForm.phone}
              onChange={(e) => setSendForm((prev) => ({ ...prev, phone: e.target.value }))}
              required
            />
          </FormField>

          <FormField label="Nama Penerima (Opsional)" id="wa-name">
            <Input
              id="wa-name"
              type="text"
              placeholder="Contoh: Ahmad Faiz"
              value={sendForm.name}
              onChange={(e) => setSendForm((prev) => ({ ...prev, name: e.target.value }))}
            />
          </FormField>

          <FormField label="Isi Pesan WhatsApp" id="wa-message" required>
            <Textarea
              id="wa-message"
              rows={4}
              value={sendForm.message}
              onChange={(e) => setSendForm((prev) => ({ ...prev, message: e.target.value }))}
              required
            />
          </FormField>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <Button type="button" variant="secondary" onClick={() => setSendModalOpen(false)} disabled={sending}>
              Batal
            </Button>
            <Button type="submit" variant="primary" icon={Send} isLoading={sending}>
              Kirim Sekarang
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
